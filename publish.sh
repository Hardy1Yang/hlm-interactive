#!/usr/bin/env bash
# Publish lab/ to docs/ (GitHub Pages) as HLM 互動內容 and check the page.
# To refresh the HS&B numbers first: Rscript R/10_hsb_models.R && Rscript R/20_model_builder.R
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p docs
rsync -a --delete --delete-excluded --exclude hlm-lab.html lab/ docs/
cp lab/hlm-lab.html docs/index.html
touch docs/.nojekyll
python3 tests/check_lab.py
echo "pages: docs/index.html"
