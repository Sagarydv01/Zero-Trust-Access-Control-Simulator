import os

os.environ["ENVIRONMENT"] = "development"
os.environ.pop("DATABASE_URL", None)

from app import create_app


def main():
    app = create_app()

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False,
        use_reloader=False,
        threaded=True
    )


if __name__ == "__main__":
    main()