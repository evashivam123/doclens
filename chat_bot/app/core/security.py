import jwt
from bson import ObjectId
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings
from app.core.database import Database

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Bearer token required")
    if not settings.jwt_secret:
        raise HTTPException(status_code=503, detail="JWT authentication is not configured")
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        user_id = payload.get("sub")
        if not user_id or not ObjectId.is_valid(user_id):
            raise ValueError("Invalid subject")
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired access token") from None

    database: Database = request.app.state.database
    user = database.db.users.find_one(
        {"_id": ObjectId(user_id)},
        {"name": 1, "email": 1},
    )
    if user is None:
        raise HTTPException(status_code=401, detail="Account no longer exists")
    return {"id": str(user["_id"]), "name": user.get("name"), "email": user.get("email")}
