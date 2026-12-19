# Pokerion — Competitive Poker League Platform

Competitive poker league platform с клубами, турнирами, рейтингами и real-time мультиплеером.

## Стек технологий

- **Next.js 16** (App Router, Turbopack)
- **Prisma 7** + PostgreSQL
- **NextAuth.js v5** (JWT sessions)
- **Socket.IO** (real-time poker)
- **Tailwind CSS** + shadcn/ui
- **Zustand** (client state)

## 3 слоя экономики

1. **Platform Points** — за активность, рефералы, квесты
2. **Club Chips** — внутри клубов, локальная игра
3. **Global Chips** — единая валюта для кросс-клубных игр

## Быстрый старт

```bash
# 1. Установка зависимостей
npm install

# 2. Настроить .env
# DATABASE_URL="postgresql://postgres:<PASSWORD>@localhost:5432/pokerion"
# NEXTAUTH_SECRET="<REDACTED>"
# NEXTAUTH_URL="http://localhost:3000"

# 3. Создать БД и применить схему
npx prisma db push

# 4. Сгенерировать Prisma Client
npx prisma generate

# 5. (опционально) Заполнить квестами
npm run db:seed

# 6. Запустить dev-сервер
npm run dev

# 7. Для Socket.IO (в отдельном терминале)
npm run dev:socket
```

## Структура проекта

```
pokerion/
├── prisma/schema.prisma         # Модели БД
├── server.ts                    # Custom server для Socket.IO
├── src/
│   ├── app/
│   │   ├── page.tsx             # Landing
│   │   ├── login/               # Авторизация
│   │   ├── register/            # Регистрация
│   │   ├── dashboard/           # Dashboard
│   │   ├── clubs/               # Клубы
│   │   ├── game/[id]/           # Покерный стол
│   │   ├── tournaments/         # Турниры
│   │   ├── leaderboard/         # Рейтинги
│   │   ├── profile/[id]/        # Профиль
│   │   └── api/                 # API routes
│   ├── lib/
│   │   ├── poker/               # Движок Texas Hold'em
│   │   ├── auth.ts              # NextAuth config
│   │   └── prisma.ts            # Prisma client
│   ├── components/
│   │   ├── game/                # Покерный стол UI
│   │   ├── club/                # Клуб компоненты
│   │   └── ui/                  # shadcn
│   ├── hooks/                   # useSocket
│   ├── store/                   # Zustand stores
│   └── server/socket.ts         # Socket.IO server
```

## Фичи

- Регистрация / логин (credentials)
- Создание и управление клубами
- Покерный стол (Texas Hold'em) с real-time
- Турниры с buy-in и призовым фондом
- Конвертация Club Chips ↔ Global Chips
- Рейтинговая система и лидерборд
- Реферальная программа
- Система квестов и достижений
- Профили игроков со статистикой
