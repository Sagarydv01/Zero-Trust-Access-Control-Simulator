from sqlalchemy import inspect, text
from app import create_app, db

app = create_app()

with app.app_context():
    # Show which database this migration will use.
    print("Database:", db.engine.url.database)

    inspector = inspect(db.engine)

    # Make sure the existing user table is present.
    if not inspector.has_table("user"):
        raise RuntimeError(
            "User table not found. Migration cancelled."
        )

    columns = {
        column["name"]
        for column in inspector.get_columns("user")
    }

    if "pending_mfa_secret" in columns:
        print("Migration already applied. No changes needed.")
    else:
        with db.engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE user "
                    "ADD COLUMN pending_mfa_secret VARCHAR(64)"
                )
            )

        print("Migration completed successfully.")

    # Verify the column exists.
    updated_columns = {
        column["name"]
        for column in inspect(db.engine).get_columns("user")
    }

    if "pending_mfa_secret" not in updated_columns:
        raise RuntimeError("Migration verification failed.")

    print("Verified: pending_mfa_secret exists.")