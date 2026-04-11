"""
Upload handler utilities for user-provided financial data.
Validates OHLCV columns and manages uploaded files.
"""

import os
import uuid
from pathlib import Path
import json
from typing import Tuple, Optional
import pandas as pd


UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
OHLCV_COLUMNS = {'open', 'high', 'low', 'close', 'volume', 'date'}


def ensure_upload_directory():
    """Create uploads directory if it doesn't exist."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def get_user_upload_dir(user_id: int) -> Path:
    """Get user-specific upload directory."""
    user_dir = UPLOAD_DIR / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)
    return user_dir


def validate_ohlcv_columns(df: pd.DataFrame) -> Tuple[bool, Optional[str], Optional[list]]:
    """
    Validate that CSV only contains OHLCV columns (plus date).
    
    Args:
        df: DataFrame with uploaded data
        
    Returns:
        Tuple of (is_valid, error_message, valid_columns)
    """
    # Normalize column names to lowercase
    df.columns = df.columns.str.lower()
    
    # Remove whitespace
    df.columns = df.columns.str.strip()
    
    available_cols = set(df.columns)
    
    # Required columns
    if 'date' not in available_cols:
        return False, "Missing required 'date' column", None
    
    if 'close' not in available_cols:
        return False, "Missing required 'close' column", None
    
    # Check for unexpected columns beyond OHLCV + date
    unexpected = available_cols - OHLCV_COLUMNS
    if unexpected:
        return False, f"Invalid columns found: {', '.join(sorted(unexpected))}. Only OHLCV and date columns are allowed.", None
    
    # Get valid columns
    valid_cols = sorted(list(available_cols))
    return True, None, valid_cols


def save_uploaded_file(
    file_content: bytes,
    filename: str,
    user_id: int,
    dataset_name: Optional[str] = None,
    dataset_description: Optional[str] = None
) -> Tuple[bool, Optional[str], Optional[str]]:
    """
    Save uploaded CSV file and validate it.
    
    Args:
        file_content: Raw file bytes
        filename: Original filename
        user_id: ID of user uploading the file
        
    Returns:
        Tuple of (success, error_message, file_id)
    """
    try:
        ensure_upload_directory()
        user_dir = get_user_upload_dir(user_id)
        
        # Create unique filename
        file_id = str(uuid.uuid4())
        file_ext = Path(filename).suffix.lower()
        
        if file_ext not in ['.csv']:
            return False, "Only CSV files are supported", None
        
        # Save file
        file_path = user_dir / f"{file_id}.csv"
        with open(file_path, 'wb') as f:
            f.write(file_content)
        
        # Load and validate
        df = pd.read_csv(file_path)
        
        # Check if data is empty
        if len(df) == 0:
            file_path.unlink()  # Delete the file
            return False, "CSV file is empty", None
        
        # Validate OHLCV columns
        is_valid, error_msg, valid_cols = validate_ohlcv_columns(df)
        
        if not is_valid:
            file_path.unlink()  # Delete the file
            return False, error_msg, None
        
        # Save metadata
        meta_path = user_dir / f"{file_id}.json"
        metadata = {
            "dataset_name": dataset_name,
            "dataset_description": dataset_description,
            "filename": filename
        }
        with open(meta_path, 'w') as f:
            json.dump(metadata, f)
        
        return True, None, file_id
        
    except pd.errors.ParserError:
        return False, "Invalid CSV file format", None
    except Exception as e:
        return False, f"Error processing file: {str(e)}", None


def load_uploaded_file(user_id: int, file_id: str) -> Tuple[Optional[pd.DataFrame], Optional[str]]:
    """
    Load a previously uploaded CSV file.
    
    Args:
        user_id: ID of user who uploaded the file
        file_id: Unique file ID
        
    Returns:
        Tuple of (dataframe, error_message)
    """
    try:
        user_dir = get_user_upload_dir(user_id)
        file_path = user_dir / f"{file_id}.csv"
        
        if not file_path.exists():
            return None, "File not found"
        
        df = pd.read_csv(file_path)
        
        # Standardize column names
        df.columns = df.columns.str.lower().str.strip()
        
        # Parse date column
        df['date'] = pd.to_datetime(df['date'])
        
        return df, None
        
    except Exception as e:
        return None, f"Error loading file: {str(e)}"


def delete_uploaded_file(user_id: int, file_id: str) -> Tuple[bool, Optional[str]]:
    """
    Delete an uploaded file.
    
    Args:
        user_id: ID of user who uploaded the file
        file_id: Unique file ID
        
    Returns:
        Tuple of (success, error_message)
    """
    try:
        user_dir = get_user_upload_dir(user_id)
        file_path = user_dir / f"{file_id}.csv"
        
        if not file_path.exists():
            return False, "File not found"
        
        file_path.unlink()

        # Delete metadata
        meta_path = user_dir / f"{file_id}.json"
        if meta_path.exists():
            meta_path.unlink()

        return True, None
        
    except Exception as e:
        return False, f"Error deleting file: {str(e)}"


def get_user_uploads(user_id: int) -> list:
    """
    Get list of all uploads for a user.
    
    Args:
        user_id: ID of user
        
    Returns:
        List of upload file IDs
    """
    user_dir = get_user_upload_dir(user_id)
    return [f.stem for f in user_dir.glob("*.csv")]
