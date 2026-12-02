#!/bin/bash
# AeroTrack Ingest Service Deployment Script for Ubuntu/Debian VPS
# Run as root or with sudo on your Interserver VPS

set -e

echo "🚀 AeroTrack Ingest Service Deployment"
echo "========================================"

# Configuration
SUPABASE_URL="https://jmeokeatxqbiblxabvpq.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="sb_secret_YOUR_KEY_HERE"  # Replace with actual key
APP_DIR="/opt/aerotrack-ingest"
SERVICE_NAME="aerotrack-ingest"

echo "1. Installing Node.js 22..."
if ! command -v node &> /dev/null || [[ $(node -v | cut -d'v' -f2 | cut -d'.' -f1) -lt 22 ]]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y nodejs
else
    echo "✓ Node.js $(node -v) already installed"
fi

echo "2. Installing pnpm..."
if ! command -v pnpm &> /dev/null; then
    npm install -g pnpm
else
    echo "✓ pnpm already installed"
fi

echo "3. Installing build tools..."
apt-get update
apt-get install -y git curl ufw

echo "4. Creating app directory..."
mkdir -p $APP_DIR
cd $APP_DIR

echo "5. Cloning repository..."
if [ ! -d ".git" ]; then
    git clone https://github.com/Munyah17/AeroTrackPro.git .
else
    git pull origin main
fi

echo "6. Installing dependencies..."
pnpm install --frozen-lockfile --filter @aerotrack/ingest...

echo "7. Building TypeScript..."
cd apps/ingest
pnpm build

echo "8. Creating environment file..."
cat > .env << EOF
SUPABASE_URL=$SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE_KEY
NODE_ENV=production
EOF
chmod 600 .env

echo "9. Setting up systemd service..."
cat > /etc/systemd/system/$SERVICE_NAME.service << EOF
[Unit]
Description=AeroTrack Pro Ingest Service
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$APP_DIR/apps/ingest
Environment=NODE_ENV=production
ExecStart=/usr/bin/node --env-file=.env dist/index.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=$SERVICE_NAME

[Install]
WantedBy=multi-user.target
EOF

echo "10. Configuring firewall..."
ufw allow 22/tcp    # SSH
ufw allow 5001/tcp  # GPS103
ufw allow 5004/tcp  # Queclink
ufw allow 5013/tcp  # H02
ufw allow 5015/tcp  # JT808
ufw allow 5020/tcp  # Meitrack
ufw allow 5023/tcp  # GT06
ufw allow 5027/tcp  # Teltonika
ufw allow 5045/tcp  # VT200
ufw allow 5049/tcp  # Topflytech
ufw allow 5064/tcp  # Eelink
ufw allow 5093/tcp  # Watch/365GPS
ufw --force enable

echo "11. Starting service..."
systemctl daemon-reload
systemctl enable $SERVICE_NAME
systemctl start $SERVICE_NAME

echo "12. Checking status..."
sleep 2
systemctl status $SERVICE_NAME --no-pager

echo ""
echo "✅ Deployment complete!"
echo ""
echo "Next steps:"
echo "1. Test connectivity: telnet YOUR_VPS_IP 5023"
echo "2. Check logs: journalctl -u $SERVICE_NAME -f"
echo "3. Update DNS/firewall to point trackers to this VPS IP"
echo "4. Once stable, remove Fly.io to save costs"
