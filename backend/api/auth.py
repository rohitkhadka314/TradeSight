"""
Authentication routes: signup, login, Google OAuth, and protected me endpoint.
"""

from datetime import datetime, timedelta
import os
import random
import string
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from backend import schemas
from backend.schemas import UpdateSubscriptionRequest
from backend.database import get_db
from backend.models import User

try:
    from google.oauth2 import id_token
    from google.auth.transport import requests as google_requests
    GOOGLE_AUTH_AVAILABLE = True
except ImportError:
    GOOGLE_AUTH_AVAILABLE = False

router = APIRouter(prefix="/auth", tags=["auth"])

# Security settings
SECRET_KEY = os.getenv("SECRET_KEY", "changeme-in-prod")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

# Use PBKDF2-SHA256 to avoid bcrypt backend/version issues and 72-byte limits.
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# Utility functions
def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return db.query(User).filter(User.email == email).first()


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    return db.query(User).filter(User.username == username).first()


def authenticate_user(db: Session, username_or_email: str, password: str) -> Optional[User]:
    """Authenticate user by username or email."""
    # Try username first
    user = get_user_by_username(db, username_or_email)
    
    # If not found by username, try email
    if not user:
        user = get_user_by_email(db, username_or_email)
    
    # Verify password
    if not user or not verify_password(password, user.hashed_password):
        return None
    
    return user


def generate_reset_code() -> str:
    """Generate a random 6-digit reset code."""
    return ''.join(random.choices(string.digits, k=6))


# Routes
@router.post("/signup", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
def signup(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    """Create a new user with hashed password."""
    # Check uniqueness
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")

    user = User(
        username=payload.username,
        email=payload.email,
        hashed_password=get_password_hash(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=schemas.Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Authenticate user and return JWT access token.
    Accepts both username and email for login.
    """
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": str(user.id)})
    return {"access_token": access_token, "token_type": "bearer"}


def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> User:
    """Resolve current user from JWT token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    try:
        user = db.query(User).filter(User.id == int(user_id)).first()
        if user is None:
            raise credentials_exception
        return user
    except (ValueError, TypeError):
        raise credentials_exception


def get_user_with_tier(
    required_tier: str = "normal",
) -> callable:
    """
    Create a dependency that validates subscription tier.
    
    Usage:
        @router.get("/premium_feature")
        async def premium_feature(user: User = Depends(get_user_with_tier("premium")):
            ...
    
    Args:
        required_tier: One of "normal", "pro", or "premium"
    
    Returns:
        Dependency function that returns User if tier requirement met
    """
    tier_rank = {"normal": 0, "pro": 1, "premium": 2}
    
    async def validate_tier(current_user: User = Depends(get_current_user)) -> User:
        user_rank = tier_rank.get(current_user.subscription_tier, 0)
        required_rank = tier_rank.get(required_tier, 0)
        
        if user_rank < required_rank:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This feature requires {required_tier} subscription. Your tier: {current_user.subscription_tier}",
            )
        return current_user
    
    return validate_tier


@router.get("/me", response_model=schemas.UserOut)
def read_users_me(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's info."""
    return current_user


@router.post("/google", response_model=schemas.Token)
def google_login(
    payload: schemas.GoogleTokenRequest,
    db: Session = Depends(get_db)
):
    """
    Exchange Google ID token for app access token.
    Frontend sends the Google token received from Google login.
    """
    if not GOOGLE_AUTH_AVAILABLE:
        raise HTTPException(
            status_code=500,
            detail="Google authentication is not configured"
        )
    
    try:
        # Verify Google token
        idinfo = id_token.verify_oauth2_token(
            payload.token,
            google_requests.Request(),
            GOOGLE_CLIENT_ID
        )
        
        email = idinfo.get("email")
        name = idinfo.get("name", "")
        
        if not email:
            raise HTTPException(
                status_code=400,
                detail="Email not provided by Google"
            )
        
        # Find or create user
        user = db.query(User).filter(User.email == email).first()
        if not user:
            # Generate username from email if not exists
            username = email.split("@")[0]
            # Ensure username is unique
            counter = 1
            base_username = username
            while db.query(User).filter(User.username == username).first():
                username = f"{base_username}{counter}"
                counter += 1
            
            # Create new user with random password
            user = User(
                username=username,
                email=email,
                hashed_password=get_password_hash(os.urandom(32).hex()),
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        
        # Generate app access token
        access_token = create_access_token(data={"sub": str(user.id)})
        return {"access_token": access_token, "token_type": "bearer"}
        
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid Google token: {str(e)}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Google authentication failed: {str(e)}"
        )


@router.post("/forgot-password", response_model=schemas.ResetPasswordResponse)
def forgot_password(
    payload: schemas.ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    """
    Request password reset by email.
    Generates a 6-digit reset code and sends it to the user's email.
    """
    user = get_user_by_email(db, payload.email)
    if not user:
        # Don't reveal whether email exists (security best practice)
        return {"message": "If this email exists, a reset code has been sent"}
    
    # Generate reset code
    reset_code = generate_reset_code()
    reset_code_expiry = datetime.utcnow() + timedelta(minutes=15)
    
    user.reset_code = reset_code
    user.reset_code_expiry = reset_code_expiry
    db.commit()
    
    # TODO: Send email with reset code
    # For now, we'll just print it (in production, use SendGrid, AWS SES, etc.)
    print(f"Reset code for {payload.email}: {reset_code}")
    
    # Return code in response for development/testing
    return {"message": "Reset code has been sent to your email", "reset_code": reset_code}


@router.post("/verify-reset-code", response_model=schemas.ResetPasswordResponse)
def verify_reset_code(
    payload: schemas.VerifyResetCodeRequest,
    db: Session = Depends(get_db)
):
    """
    Verify the reset code sent to user's email.
    Code must not be expired (15 minutes).
    """
    user = get_user_by_email(db, payload.email)
    if not user:
        raise HTTPException(
            status_code=400,
            detail="Invalid email address"
        )
    
    if not user.reset_code or user.reset_code != payload.code:
        raise HTTPException(
            status_code=400,
            detail="Invalid reset code"
        )
    
    if user.reset_code_expiry and datetime.utcnow() > user.reset_code_expiry:
        raise HTTPException(
            status_code=400,
            detail="Reset code has expired. Please request a new one."
        )
    
    return {"message": "Reset code verified successfully"}


@router.post("/reset-password", response_model=schemas.ResetPasswordResponse)
def reset_password(
    payload: schemas.ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    """
    Reset user password using verified reset code.
    """
    user = get_user_by_email(db, payload.email)
    if not user:
        raise HTTPException(
            status_code=400,
            detail="Invalid email address"
        )
    
    if not user.reset_code or user.reset_code != payload.code:
        raise HTTPException(
            status_code=400,
            detail="Invalid reset code"
        )
    
    if user.reset_code_expiry and datetime.utcnow() > user.reset_code_expiry:
        raise HTTPException(
            status_code=400,
            detail="Reset code has expired. Please request a new one."
        )
    
    # Update password
    user.hashed_password = get_password_hash(payload.new_password)
    user.reset_code = None
    user.reset_code_expiry = None
    db.commit()
    
    return {"message": "Password reset successfully"}


VALID_TIERS = {"normal", "pro", "premium"}


@router.patch("/subscription", response_model=schemas.UserOut)
def update_subscription(
    payload: UpdateSubscriptionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update the current user's subscription tier.
    Accepted values: normal | pro | premium.
    """
    if payload.tier not in VALID_TIERS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid tier '{payload.tier}'. Must be one of: {', '.join(sorted(VALID_TIERS))}",
        )

    current_user.subscription_tier = payload.tier
    db.commit()
    db.refresh(current_user)
    return current_user


