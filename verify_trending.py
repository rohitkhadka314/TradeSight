import requests
import datetime
import json
import sys

BASE_URL = "http://127.0.0.1:8000"
TEST_EMAIL = "test_trending@example.com"
TEST_PASSWORD = "password123"
TEST_USERNAME = "test_trending_user"

def get_auth_token():
    # 1. Try Signup
    signup_data = {
        "username": TEST_USERNAME,
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD
    }
    try:
        requests.post(f"{BASE_URL}/auth/signup", json=signup_data)
        # We don't care if it fails (likely already exists), we just proceed to login
    except Exception:
        pass

    # 2. Login
    login_data = {
        "username": TEST_EMAIL,
        "password": TEST_PASSWORD
    }
    resp = requests.post(f"{BASE_URL}/auth/login", data=login_data)
    if resp.status_code != 200:
        print(f"Login failed: {resp.text}")
        sys.exit(1)
    
    return resp.json()["access_token"]

def test_trending(token):
    headers = {"Authorization": f"Bearer {token}"}
    
    with open("verification_output.txt", "w") as f:
        # Test 1: Today (Live/Cached)
        f.write("\n--- Testing Today's Trending ---\n")
        resp = requests.get(f"{BASE_URL}/forecast/trending", headers=headers)
        if resp.status_code == 200:
            data = resp.json()
            f.write(f"Success! Source: {data.get('source')}, Date: {data.get('date')}, Count: {data.get('total')}\n")
        else:
            f.write(f"Failed: {resp.status_code} - {resp.text}\n")

        # Test 2: Past Date (Expected Empty)
        past_date = "2026-02-17"
        f.write(f"\n--- Testing Past Date ({past_date}) ---\n")
        resp = requests.get(f"{BASE_URL}/forecast/trending?date={past_date}", headers=headers)
        if resp.status_code == 200:
            data = resp.json()
            f.write(f"Success! Source: {data.get('source')}, Date: {data.get('date')}, Count: {data.get('total')}\n")
            if data.get('total') == 0:
                f.write("Verified: No data for past date as expected.\n")
            else:
                f.write("Warning: Data found for past date? (Unexpected unless manually inserted)\n")
        else:
            f.write(f"Failed: {resp.status_code} - {resp.text}\n")

def main():
    try:
        # Check health
        requests.get(f"{BASE_URL}/health", timeout=2)
        
        token = get_auth_token()
        print(f"Got access token")
        
        test_trending(token)
        
    except requests.exceptions.ConnectionError:
        print("Error: Backend is not running at http://127.0.0.1:8000")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    main()
