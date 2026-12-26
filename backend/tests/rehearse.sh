set -eu
export DATABASE_URL="${DATABASE_URL%/*}/arce_rehearsal"
export PYTHONPATH=.
alembic upgrade head
alembic check
python -m app.seed
python /checks/postgres.py
