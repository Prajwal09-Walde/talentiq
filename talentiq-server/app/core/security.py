import hmac
import hashlib
import base64
import json
from datetime import datetime, timezone, timedelta
from typing import Optional

from app.core.config import settings

def base64url_encode(data: bytes) -> str:
    """Base64url-encode bytes to string, removing padding and replacing URL-unsafe chars."""
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def base64url_decode(data: str) -> bytes:
    """Base64url-decode string to bytes, restoring padding and URL-unsafe chars."""
    padding = '=' * (4 - (len(data) % 4))
    # Replace back potential URL-safe variants if not covered by urlsafe_b64decode
    clean_data = data.replace('-', '+').replace('_', '/')
    return base64.b64decode(clean_data + padding)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generates a standard-compliant signed JWT token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({
        "exp": int(expire.timestamp()),
        "iat": int(datetime.now(timezone.utc).timestamp())
    })
    
    # 1. Header
    header = {"alg": "HS256", "typ": "JWT"}
    header_json = json.dumps(header, separators=(',', ':')).encode('utf-8')
    header_b64 = base64url_encode(header_json)
    
    # 2. Payload
    payload_json = json.dumps(to_encode, separators=(',', ':')).encode('utf-8')
    payload_b64 = base64url_encode(payload_json)
    
    # 3. Signature
    signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
    signature = hmac.new(
        settings.JWT_SECRET_KEY.encode('utf-8'),
        signing_input,
        hashlib.sha256
    ).digest()
    signature_b64 = base64url_encode(signature)
    
    return f"{header_b64}.{payload_b64}.{signature_b64}"

def decode_access_token(token: str) -> Optional[dict]:
    """Decodes and validates a standard signed JWT token. Returns payload or None."""
    try:
        parts = token.split('.')
        if len(parts) != 3:
            return None
            
        header_b64, payload_b64, signature_b64 = parts
        
        # Verify Signature
        signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
        expected_signature = hmac.new(
            settings.JWT_SECRET_KEY.encode('utf-8'),
            signing_input,
            hashlib.sha256
        ).digest()
        expected_signature_b64 = base64url_encode(expected_signature)
        
        # Secure string comparison (to prevent timing attacks)
        if not hmac.compare_digest(signature_b64, expected_signature_b64):
            return None
            
        # Parse Payload
        payload_bytes = base64url_decode(payload_b64)
        payload = json.loads(payload_bytes.decode('utf-8'))
        
        # Check Expiry
        exp = payload.get("exp")
        if exp is None:
            return None
        if datetime.now(timezone.utc).timestamp() > exp:
            return None  # Expired
            
        return payload
    except Exception:
        return None

def hash_password(password: str) -> str:
    """Securely hashes a plain-text password using standard-library PBKDF2-HMAC-SHA256."""
    import os
    salt = os.urandom(16)
    hashed = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    return f"{salt.hex()}:{hashed.hex()}"

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain-text password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        salt_hex, hash_hex = hashed_password.split(':')
        salt = bytes.fromhex(salt_hex)
        expected_hash = bytes.fromhex(hash_hex)
        computed_hash = hashlib.pbkdf2_hmac('sha256', plain_password.encode('utf-8'), salt, 100000)
        return hmac.compare_digest(computed_hash, expected_hash)
    except Exception:
        return False

