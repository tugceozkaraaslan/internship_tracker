from uuid import UUID

from .models import Application, ApplicationPatch


class MemoryStore:
    def __init__(self):
        self.applications: dict[UUID, dict[str, Application]] = {}

    async def check(self) -> None:
        pass

    async def list(self, user_id: UUID) -> list[Application]:
        return list(self.applications.get(user_id, {}).values())

    async def get(self, id: str, user_id: UUID) -> Application | None:
        return self.applications.get(user_id, {}).get(id)

    async def create(self, application: Application, user_id: UUID) -> Application:
        self.applications.setdefault(user_id, {})[application.id] = application
        return application

    async def update(self, id: str, changes: ApplicationPatch, user_id: UUID) -> Application | None:
        application = await self.get(id, user_id)
        if application is None:
            return None
        updated = application.model_copy(update=changes)
        self.applications[user_id][id] = updated
        return updated

    async def delete(self, id: str, user_id: UUID) -> bool:
        return self.applications.get(user_id, {}).pop(id, None) is not None
