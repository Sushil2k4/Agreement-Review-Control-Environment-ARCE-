"""Generate missing local configuration without exposing or rotating credentials."""
from pathlib import Path
import secrets
env=Path(".env")
existing={line.partition("=")[0]:line.partition("=")[2] for line in env.read_text("utf-8-sig").splitlines()} if env.exists() else {}
for key in ("POSTGRES_PASSWORD","SESSION_KEY","DEMO_PASSWORD"):
 if not existing.get(key):existing[key]=secrets.token_hex(32)
if not env.exists():env.touch(mode=0o600)
env.write_text("\n".join(k+"="+v if v else k for k,v in existing.items())+"\n",encoding="utf8")
