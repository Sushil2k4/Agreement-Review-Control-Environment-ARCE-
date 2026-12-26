"""Add missing demo settings without printing or rotating credentials."""

from pathlib import Path
import secrets


def configure(env: Path) -> None:
    if not env.exists():
        env.touch(mode=0o600)
    lines = env.read_text("utf-8-sig").splitlines()
    changed = False
    for key in ("POSTGRES_PASSWORD", "SESSION_KEY", "DEMO_PASSWORD"):
        entries = [
            i for i, line in enumerate(lines) if line.partition("=")[0].strip() == key
        ]
        if entries and lines[entries[-1]].partition("=")[2].strip():
            continue
        setting = key + "=" + secrets.token_hex(32)
        if entries:
            lines[entries[-1]] = setting
        else:
            lines.append(setting)
        changed = True
    if changed:
        env.write_text("\n".join(lines) + "\n", encoding="utf8")


if __name__ == "__main__":
    configure(Path(".env"))
