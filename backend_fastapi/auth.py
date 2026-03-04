from passlib.context import CryptContext
import hashlib
from jose import JWTError, jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

SECRET_KEY = "supersecretkey"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

def hash_password(password: str):
    # bcrypt has a 72-byte input limit. To avoid silent truncation we
    # pre-hash the password with SHA-256 which produces a fixed-length
    # 64-character hex string. This preserves arbitrary-length input
    # and keeps compatibility with bcrypt via passlib.
    prepared = hashlib.sha256(password.encode("utf-8")).hexdigest()
    return pwd_context.hash(prepared)

def verify_password(plain, hashed):
    # Apply the same SHA-256 pre-hash before verification.
    prepared = hashlib.sha256(plain.encode("utf-8")).hexdigest()
    return pwd_context.verify(prepared, hashed)

def create_access_token(data: dict):
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode = data.copy()
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
