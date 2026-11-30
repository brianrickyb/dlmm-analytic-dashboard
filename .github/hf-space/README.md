---
title: Binwise ML
emoji: 📊
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: FinBERT sentiment and XAU direction model for Binwise
---

# Binwise ML service

FastAPI service for [Binwise](https://github.com/brianrickyb/dlmm-analytic-dashboard): FinBERT news sentiment and the
XAU/USD direction baseline. It is synced automatically from the repository's `ml-service/` folder, so don't edit it here.

Every `/predict/*` route requires the `X-API-Key` header. Only `/health` is public.
