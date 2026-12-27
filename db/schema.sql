-- «Математика в клетку» — схема базы Cloudflare D1
-- Применение:  wrangler d1 execute mvk-db --remote --file=db/schema.sql
-- (или вставить содержимое в консоль D1 в панели Cloudflare)

-- Семья = один родитель, вошедший через Gmail. owner_email — его адрес.
-- active = 0 — семья отключена администратором (см. /admin): войти нельзя,
-- но данные (дети, прогресс, PIN) сохраняются и админ может включить её обратно.
CREATE TABLE IF NOT EXISTS families (
  id          TEXT PRIMARY KEY,
  owner_email TEXT UNIQUE NOT NULL,
  created_at  INTEGER NOT NULL,
  last_login  INTEGER,
  active      INTEGER NOT NULL DEFAULT 1
);
-- С версии 2.2.0 сервер сам добавляет колонку active и таблицы join_requests/consents
-- при первом запросе (ensureSchema в functions/api/[[route]].js) — вручную ничего делать не нужно.

-- Gmail ребёнка -> семья. Заполняется автоматически, когда родитель
-- вписывает адрес ребёнка в кабинете родителя (см. PUT /api/doc kids/list).
CREATE TABLE IF NOT EXISTS kid_emails (
  email     TEXT PRIMARY KEY,
  family_id TEXT NOT NULL
);

-- Данные семьи в виде документов:
--   kids/list        — список детей {id,name,pin,grade,email,active}, пароль родителя.
--                       active:false у ребёнка — он отключён администратором (см. /admin):
--                       не виден и не выбирается в приложении, но прогресс не стирается.
--   progress/<kidId> — прогресс одного ребёнка (практика, тесты, диагностика)
CREATE TABLE IF NOT EXISTS docs (
  family_id  TEXT NOT NULL,
  path       TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (family_id, path)
);

-- Обращения в поддержку (вопросы, предложения, ошибки, запросы PIN)
CREATE TABLE IF NOT EXISTS support (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  family_id  TEXT,
  email      TEXT,
  kind       TEXT NOT NULL,          -- question | idea | bug | pin
  message    TEXT NOT NULL,
  meta       TEXT,                   -- JSON: версия, экран, ребёнок, браузер
  status     TEXT NOT NULL DEFAULT 'new',   -- new | done
  emailed    INTEGER NOT NULL DEFAULT 0
);

-- Ограничение частоты (сообщения в поддержку, попытки входа в админку)
CREATE TABLE IF NOT EXISTS attempts (
  k  TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_k ON attempts(k, ts);

-- Запросы ученика на вступление в семью (ученик входит со своей почтой, указывает
-- почту родителя, имя, класс и PIN; родитель одобряет или отклоняет в кабинете).
-- status: pending | approved | rejected | cancelled
CREATE TABLE IF NOT EXISTS join_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  INTEGER NOT NULL,
  kid_email   TEXT NOT NULL,
  family_id   TEXT NOT NULL,
  name        TEXT NOT NULL,
  grade       INTEGER,
  pin         TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  decided_at  INTEGER
);
CREATE INDEX IF NOT EXISTS join_requests_family ON join_requests(family_id, status);
CREATE INDEX IF NOT EXISTS join_requests_kid ON join_requests(kid_email);

-- Принятие пользовательского соглашения (родитель — за семью; ученик — правила для ученика).
-- doc_version = TERMS_VERSION на момент согласия; ip и браузер — как доказательство согласия.
CREATE TABLE IF NOT EXISTS consents (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  INTEGER NOT NULL,
  email       TEXT NOT NULL,
  family_id   TEXT,
  role        TEXT NOT NULL,          -- parent | kid
  doc_version TEXT NOT NULL,
  ip          TEXT,
  ua          TEXT
);
CREATE INDEX IF NOT EXISTS consents_family ON consents(family_id, role);

-- ========== Монетизация (в. 2.64.0 — заготовка инфраструктуры) ==========
-- Цены ещё НЕ определены (сознательное решение — см. раздел «Монетизация» в
-- статус-документе проекта): таблицы и колонки уже созданы, чтобы наполнить их
-- ценами позже без переделки схемы. Тарифы (id/классы/функции/название) живут
-- в коде — var PLANS в index.html, — не в базе: сама база хранит только то, что
-- относится к конкретной семье/платежу/ваучеру.

-- План семьи и до какого момента он оплачен.
-- plan       — id из PLANS в index.html ('basic_2_4'|'full_2_4'|'basic_5_9'|'full_5_9') или NULL
--              (NULL = нет активного платного плана, только бесплатный пробный доступ).
-- paid_until — конец оплаченного периода, unix ms; NULL = нет активной оплаты.
-- ru_plan / ru_paid_until — в. 2.116.0, то же самое для второго продукта, «Русский язык
--              в полоску» (/russian/): id 'ru_basic_2_4'|'ru_full_2_4'|'ru_basic_5_9'|'ru_full_5_9'.
--              Тарифы двух продуктов независимы: покупка/возврат одного не трогает другой.
-- Там же: ai_messages.subject ('russian' для Полосатика, NULL = математика) — истории
--              двух помощников не смешиваются; документы docs с путём ru/progress/<kidId> —
--              прогресс ученика по русскому (математика по-прежнему в progress/<kidId>).
-- Добавляются как ALTER TABLE к уже существующей families — см. ensureSchema()
-- в functions/api/[[route]].js, который применяет это сам при первом запросе.

-- История платежей (для сверки с провайдером оплаты и для админки).
-- provider/provider_ref — в. 2.80.0, провайдер оплаты (сейчас 'paddle') и его id транзакции;
-- stripe_session_id/stripe_payment_intent остались от более ранней заготовки под Stripe,
-- не удалены (не мешают, просто не используются новым кодом).
CREATE TABLE IF NOT EXISTS payments (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at             INTEGER NOT NULL,
  family_id              TEXT NOT NULL,
  plan                   TEXT NOT NULL,                  -- id из PLANS
  amount_cents           INTEGER,                         -- NULL, пока цена не определена
  currency               TEXT,                            -- NULL, пока цена не определена
  provider               TEXT,                            -- 'paddle' (в. 2.80.0)
  provider_ref           TEXT,                            -- id транзакции у провайдера (например Paddle txn_...)
  stripe_session_id      TEXT,                            -- не используется с в. 2.80.0, оставлено
  stripe_payment_intent  TEXT,                            -- не используется с в. 2.80.0, оставлено
  status                 TEXT NOT NULL DEFAULT 'pending', -- pending | paid | failed | refunded
  period_start           INTEGER,
  period_end             INTEGER
);
CREATE INDEX IF NOT EXISTS payments_family ON payments(family_id, status);
CREATE INDEX IF NOT EXISTS payments_session ON payments(stripe_session_id);
CREATE INDEX IF NOT EXISTS payments_provider_ref ON payments(provider, provider_ref);

-- Коды ваучеров — дают доступ к тарифу без оплаты через Stripe (пилот: школа в
-- Тбилиси, друзья; в будущем — поощрение активных пользователей, см. бэклог).
CREATE TABLE IF NOT EXISTS vouchers (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  code                   TEXT UNIQUE NOT NULL,
  created_at             INTEGER NOT NULL,
  created_by             TEXT,                            -- почта администратора
  plan                   TEXT NOT NULL,                   -- id из PLANS, какой тариф даёт
  valid_days             INTEGER NOT NULL,                -- на сколько дней продлевает paid_until при погашении
  status                 TEXT NOT NULL DEFAULT 'active',  -- active | redeemed | revoked
  redeemed_by_family_id  TEXT,
  redeemed_at            INTEGER,
  note                   TEXT
);
CREATE INDEX IF NOT EXISTS vouchers_code ON vouchers(code);
CREATE INDEX IF NOT EXISTS vouchers_status ON vouchers(status);
