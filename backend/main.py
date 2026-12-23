import asyncio
from datetime import datetime, timezone
from json import JSONDecodeError

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

app = FastAPI(title="Общий чат")


def message(kind, username, text):
    return {
        "type": kind,
        "username": username,
        "text": text,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


class ConnectionManager:
    def __init__(self):
        self.connections: dict[WebSocket, str] = {}
        self.lock = asyncio.Lock()

    async def connect(self, ws: WebSocket, name: str):
        await ws.accept()
        async with self.lock:
            if not name or len(name) > 30 or not name.isprintable():
                await ws.close(code=4000)
                return False
            if any(name.casefold() == n.casefold() for n in self.connections.values()):
                await ws.close(code=4001)
                return False
            self.connections[ws] = name
            await self.broadcast(message("system", name, f"{name} входит в чат"), exclude=ws)
            return True

    async def disconnect(self, ws: WebSocket):
        name = self.connections.pop(ws, None)
        if name is not None:
            await self.broadcast(message("system", name, f"{name} покидает чат"))

    async def broadcast(self, data, exclude=None):
        failed = []
        for client in list(self.connections):
            if client is exclude:
                continue
            try:
                await client.send_json(data)
            except (WebSocketDisconnect, OSError, RuntimeError):
                failed.append(client)
        for client in failed:
            await self.disconnect(client)


manager = ConnectionManager()


@app.websocket("/ws")
async def chat(ws: WebSocket, username: str):
    name = username.strip()
    if not await manager.connect(ws, name):
        return
    try:
        while True:
            try:
                data = await ws.receive_json()
            except JSONDecodeError:
                continue
            text = data.get("text") if isinstance(data, dict) else None
            if isinstance(text, str) and 0 < len(text.strip()) <= 2000:
                async with manager.lock:
                    if ws not in manager.connections:
                        break
                    await manager.broadcast(message("message", name, text.strip()))
    except WebSocketDisconnect:
        pass
    finally:
        async with manager.lock:
            await manager.disconnect(ws)
