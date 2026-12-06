from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.security import user_from_token
from app.db.session import get_db
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(status_code=401, detail="Invalid or expired access token")
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized
    user = user_from_token(db, credentials.credentials)
    if user is None:
        raise unauthorized
    return user
