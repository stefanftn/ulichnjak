#!/usr/bin/env bash
# Installs tippecanoe (GeoJSON -> PMTiles). Tries the Ubuntu package first, builds from source otherwise.
set -euo pipefail
if command -v tippecanoe >/dev/null; then exit 0; fi
if sudo apt-get install -y -qq tippecanoe >/dev/null 2>&1; then tippecanoe --version; exit 0; fi
echo "apt package not available, building from source"
sudo apt-get install -y -qq build-essential libsqlite3-dev zlib1g-dev >/dev/null
git clone --depth 1 https://github.com/felt/tippecanoe.git /tmp/tippecanoe
make -C /tmp/tippecanoe -j"$(nproc)" >/dev/null
sudo make -C /tmp/tippecanoe install >/dev/null
tippecanoe --version
