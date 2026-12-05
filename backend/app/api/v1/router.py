from fastapi import APIRouter

from app.api.v1 import admin, areas, health, submissions

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(areas.router)
api_router.include_router(submissions.router)
api_router.include_router(admin.router)
