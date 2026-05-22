from fastapi import APIRouter, Header, HTTPException, status, Depends
from pydantic import BaseModel
from typing import Optional

from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.db.database import db

router = APIRouter(prefix="/auth", tags=["Authentication"])

class LoginRequest(BaseModel):
    email: str
    password: str

class SignupRequest(BaseModel):
    email: str
    password: str
    role: str = "employee"
    name: Optional[str] = None

class OAuthRequest(BaseModel):
    provider: str
    email: str
    name: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

@router.post("/login")
async def login(credentials: LoginRequest):
    email = credentials.email.strip().lower()
    password = credentials.password
    
    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address and password are required"
        )
        
    user = db.get_user_by_email(email)
    if not user or not verify_password(password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid corporate email or password"
        )
        
    user_data = {
        "userId": email.replace("@", "-").replace(".", "-"),
        "email": email,
        "role": user["role"],
        "name": user["name"],
        "tenantId": "companyA"
    }
    
    token = create_access_token(data=user_data)
    
    return {
        "success": True,
        "token": token,
        "user": user_data
    }

@router.post("/signup")
async def signup(details: SignupRequest):
    email = details.email.strip().lower()
    password = details.password
    role = details.role.strip().lower()
    name = details.name
    
    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address and password are required"
        )
        
    if role not in ["hr_admin", "employee"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid account role selection"
        )
        
    existing_user = db.get_user_by_email(email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this corporate email already exists"
        )
        
    password_hash = hash_password(password)
    try:
        db.create_user(email, password_hash, role, name)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create user account: {str(e)}"
        )
        
    user_data = {
        "userId": email.replace("@", "-").replace(".", "-"),
        "email": email,
        "role": role,
        "name": name,
        "tenantId": "companyA"
    }
    
    token = create_access_token(data=user_data)
    
    return {
        "success": True,
        "token": token,
        "user": user_data
    }

@router.post("/oauth")
async def oauth_login(payload: OAuthRequest):
    email = payload.email.strip().lower()
    provider = payload.provider.strip().lower()
    
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OAuth email is required"
        )
        
    user = db.get_user_by_email(email)
    if not user:
        # Create user automatically inside simulated OAuth flow
        role = "hr_admin" if "admin" in email else "employee"
        password_hash = hash_password("OAUTH_EXTERNAL_MOCK_SECRET_123")
        db.create_user(email, password_hash, role, payload.name)
        user = db.get_user_by_email(email)
        
    user_data = {
        "userId": email.replace("@", "-").replace(".", "-"),
        "email": email,
        "role": user["role"],
        "name": user["name"],
        "tenantId": "companyA"
    }
    
    token = create_access_token(data=user_data)
    
    return {
        "success": True,
        "token": token,
        "user": user_data
    }


async def get_current_user(authorization: Optional[str] = Header(None)):
    """Dependency helper to extract the active JWT from the Bearer Authorization header."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Header"
        )
    try:
        parts = authorization.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid Authorization Header scheme (use Bearer <token>)"
            )
        token = parts[1]
        payload = decode_access_token(token)
        if not payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired or signature verification failed"
            )
        return payload
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed Authorization Header"
        )

@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Returns profile details of the active token session."""
    return {
        "success": True,
        "user": current_user
    }

@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest):
    email = payload.email.strip().lower()
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address is required"
        )
    
    user = db.get_user_by_email(email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No corporate account matches this email address"
        )
    
    from datetime import timedelta
    reset_payload = {
        "email": email,
        "purpose": "password_reset"
    }
    reset_token = create_access_token(data=reset_payload, expires_delta=timedelta(minutes=15))
    
    print(f"\n[SECURITY] PASSWORD RESET REQUESTED FOR {email}. Token:\n{reset_token}\n")
    
    return {
        "success": True,
        "message": "Reset token successfully generated. Use this token to reset your password.",
        "resetToken": reset_token
    }

@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    token = payload.token.strip()
    new_password = payload.new_password
    
    if not token or not new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token and new password are required"
        )
        
    if len(new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long"
        )
        
    decoded = decode_access_token(token)
    if not decoded or decoded.get("purpose") != "password_reset":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset token is invalid, malformed, or has expired"
        )
        
    email = decoded.get("email")
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed token context"
        )
        
    user = db.get_user_by_email(email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User account no longer exists"
        )
        
    password_hash = hash_password(new_password)
    updated = db.update_user_password(email, password_hash)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update credentials in the database"
        )
        
    return {
        "success": True,
        "message": "Password updated successfully. You can now sign in with your new credentials."
    }
