# Pokerion

[English version](README.md)

Pokerion - веб-приложение покера на Next.js и Prisma с Docker-окружением.

## Стек

Next.js, Prisma, Docker, PostgreSQL, React, Socket.IO

## Запуск

```bash
npm install
cp .env.example .env   # заполните своими значениями
npm start
```

Docker: `docker compose up -d --build` (see the compose file; provide your own `.env`).

В репозитории нет секретов, данных игроков, баз и логов. Все секреты читаются из переменных окружения (см. `.env.example`).

## Ссылки

- (none)

## Статус

Это срез живой боевой игры. Изменения автопилота и разработчиков игры синхронизируются сюда раз в сутки настоящими изменениями кода.

## Лицензия

Все права защищены (см. `LICENSE`).
