"""Environment configuration for a single RealEstate-OS instance.

Every operational value is resolved from the environment (.env file or
injected variables) per the Zero-Hardcoding Configuration Mandate
(TAD Section 5). Nothing here may contain a real key, project id,
domain, or token literal.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"

    # Firebase Admin
    firebase_service_account_key_path: str = ""
    firebase_project_id: str = ""

    # AI providers (Ticket 3+)
    gemini_api_key: str = ""
    langchain_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_embedding_model: str = "models/gemini-embedding-001"
    # Display label for health dashboard (FTLD Ticket 13).
    llm_provider_label: str = "Google Gemini"

    # System health probes (FTLD Ticket 13).
    latency_threshold_ms: int = 500
    health_check_timeout_seconds: float = 5.0

    # RAG property matching (Ticket 5): how far above the customer's
    # stated budget a listing may be and still qualify (1.1 = +10%).
    property_match_budget_headroom: float = 1.1

    # Optional SMTP for agent email alerts (Ticket 10.3.3).
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_use_tls: bool = True

    # Lead scoring thresholds (FTLD 3.3.4 — [BUDGET_THRESHOLD_VALUE]).
    # Expressed in the tenant's default currency.
    budget_threshold_vip: float = 1_000_000
    budget_threshold_hot: float = 500_000
    budget_threshold_warm: float = 100_000

    # How many transcript messages feed the AI's conversational memory.
    ai_history_limit: int = 20

    # Automated follow-ups (Ticket 9): inactivity ladder in hours
    # (24h, 3d, 7d per FTLD 9.2) and the shared secret the external
    # cron scheduler must present to trigger a sweep.
    follow_up_intervals_hours: str = "24,72,168"
    cron_secret: str = ""

    @property
    def follow_up_intervals_list(self) -> list[float]:
        return [
            float(v.strip())
            for v in self.follow_up_intervals_hours.split(",")
            if v.strip()
        ]

    # Meta / WhatsApp (Ticket 2+)
    meta_graph_api_token: str = ""
    meta_app_secret: str = ""
    whatsapp_webhook_verify_token: str = ""
    whatsapp_phone_number_id: str = ""
    meta_graph_api_base_url: str = "https://graph.facebook.com"
    meta_api_version: str = "v21.0"

    # Control Plane / Super Admin (Ticket 15). Shared secret the platform
    # owner presents as X-Control-Plane-Secret — never a tenant JWT.
    control_plane_api_secret: str = ""

    # Control Plane registry Firebase (Ticket 16). Used ONLY by provisioning
    # scripts on the platform owner's machine — never on tenant deployments.
    control_plane_firebase_service_account_key_path: str = ""
    control_plane_firebase_project_id: str = ""

    # Data portability backups (FTLD Ticket 14).
    cloud_storage_bucket_name: str = ""
    # Local backup directory for development when GCS is unavailable.
    backup_local_path: str = "./.backups"

    # CORS — comma-separated origins; set per instance via env (no hardcoded prod domains).
    allowed_origins: str = ""

    @property
    def allowed_origins_list(self) -> list[str]:
        if self.allowed_origins.strip():
            return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]
        # Local dev convenience only — production must set ALLOWED_ORIGINS explicitly.
        if self.environment == "development":
            return ["http://localhost:3000"]
        return []

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
