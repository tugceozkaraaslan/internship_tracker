import asyncio
import sys


def run_backend(coroutine):
    # Psycopg async connections on Windows require a selector event loop.
    loop_factory = asyncio.SelectorEventLoop if sys.platform == "win32" else None
    return asyncio.run(coroutine, loop_factory=loop_factory)
