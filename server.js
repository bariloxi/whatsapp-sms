const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Servir arquivos estáticos do frontend (pasta public)
app.use(express.static(path.join(__dirname, 'public')));

// Log requests
app.use((req, res, next) => {
    if (req.method !== 'GET') {
        console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    }
    next();
});

const DB_PATH = path.join(__dirname, 'database.json');

// Middleware de Autenticação
const authMiddleware = (req, res, next) => {
    const publicPaths = ['/status', '/qr', '/login', '/reset'];
    if (publicPaths.includes(req.path)) return next();

    const token = req.headers['authorization'];
    if (!token) return res.status(401).json({ error: 'Token não fornecido' });

    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    if (!db.activeSessions || !db.activeSessions.includes(token)) {
        return res.status(401).json({ error: 'Sessão inválida ou expirada' });
    }
    next();
};

app.use(authMiddleware);

// Configuração corrigida para suportar espaços ou variações do .bat
let isHeadless = true;
if (process.env.HEADLESS !== undefined) {
    const val = process.env.HEADLESS.toString().trim().toLowerCase();
    isHeadless = val !== 'false';
}

console.log(`MODO DO NAVEGADOR CONFIGURADO: ${isHeadless ? 'SEGUNDO PLANO (Headless)' : 'VISÍVEL (Janela)'}`);

const clientOptions = {
    authStrategy: new LocalAuth(),
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.3000.1012158637-alpha.html',
    },
    puppeteer: {
        headless: isHeadless,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu',
            '--disable-web-security',
            '--allow-running-insecure-content',
            '--lang=pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
            '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
        ],
        executablePath: process.env.CHROME_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
    }
};

let client = new Client(clientOptions);
let qrCodeData = null;
let clientStatus = 'DISCONNECTED';
// Removido pairingCode variable

function setupClient(c) {
    c.on('qr', (qr) => {
        console.log('QR RECEIVED (QR Code disponível para scan)');
        qrCodeData = qr;
        clientStatus = 'QR_READY';
    });

    c.on('ready', () => {
        console.log('CLIENTE CONECTADO E PRONTO!');
        qrCodeData = null;
        clientStatus = 'CONNECTED';
    });

    c.on('authenticated', () => {
        console.log('AUTENTICADO COM SUCESSO');
    });

    c.on('auth_failure', msg => {
        console.error('FALHA NA AUTENTICAÇÃO', msg);
        clientStatus = 'DISCONNECTED';
    });

    c.on('disconnected', (reason) => {
        console.log('CLIENTE DESCONECTADO', reason);
        clientStatus = 'DISCONNECTED';
        qrCodeData = null;
    });

    console.log('Iniciando inicialização do cliente...');
    c.initialize().then(() => {
        console.log('Inicialização do cliente concluída!');
    }).catch(err => {
        console.error('ERRO FATAL NA INICIALIZAÇÃO DO PUPPETEER:', err);
        clientStatus = 'DISCONNECTED';
    });
}

setupClient(client);

// API Endpoints

app.post('/reset', async (req, res) => {
    console.log('--- RESET INICIADO ---');
    try {
        if (client) {
            try {
                process.stdout.write('Finalizando cliente antigo... ');
                await client.destroy();
                process.stdout.write('OK\n');
                await new Promise(resolve => setTimeout(resolve, 2000));
            } catch (e) {
                console.error('Aviso ao finalizar cliente:', e.message);
            }
        }
        
        qrCodeData = null;
        clientStatus = 'DISCONNECTED';
        
        const authPath = path.join(__dirname, '.wwebjs_auth');
        if (fs.existsSync(authPath)) {
            try {
                process.stdout.write('Limpando pasta de sessão... ');
                fs.rmSync(authPath, { recursive: true, force: true });
                process.stdout.write('OK\n');
            } catch (err) {
                console.error('Erro ao limpar pasta:', err.message);
            }
        }

        console.log('Re-instanciando cliente...');
        client = new Client(clientOptions);
        setupClient(client);
        
        res.json({ success: true, message: 'Servidor reiniciando...' });
    } catch (err) {
        console.error('ERRO FATAL NO RESET:', err);
        res.status(500).json({ error: 'Erro interno ao resetar: ' + err.message });
    }
});

// Endpoint /request-code removido por solicitação do usuário

app.post('/login', (req, res) => {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Token é obrigatório' });
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    if (!db.activeSessions) db.activeSessions = [];
    if (db.activeSessions.includes(token)) return res.json({ success: true, message: 'Já autenticado' });
    if (db.tokens && db.tokens.includes(token)) {
        db.tokens = db.tokens.filter(t => t !== token);
        db.activeSessions.push(token);
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
        res.json({ success: true, message: 'Login realizado com sucesso' });
    } else {
        res.status(401).json({ error: 'Token inválido' });
    }
});

app.post('/logout', (req, res) => {
    const token = req.headers['authorization'];
    if (token) {
        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        if (db.activeSessions) {
            db.activeSessions = db.activeSessions.filter(t => t !== token);
            fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
        }
    }
    res.json({ success: true });
});

app.get('/status', (req, res) => {
    res.json({ status: clientStatus, hasQR: !!qrCodeData });
});

app.get('/qr', async (req, res) => {
    if (qrCodeData) {
        try {
            const url = await qrcode.toDataURL(qrCodeData);
            res.json({ qr: url });
        } catch (err) {
            res.status(500).json({ error: 'Failed to generate QR code' });
        }
    } else {
        res.status(404).json({ error: 'QR code not available' });
    }
});

app.get('/participants', (req, res) => {
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    res.json(db.participants);
});

app.post('/participants', (req, res) => {
    const { name, phone } = req.body;
    if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    db.participants.push({ name, phone: phone.replace(/\D/g, '') });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    res.json({ success: true });
});

app.post('/participants/bulk', (req, res) => {
    try {
        const { participants } = req.body;
        if (!Array.isArray(participants)) return res.status(400).json({ error: 'Array required' });
        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        if (!db.participants) db.participants = [];
        let addedCount = 0;
        participants.forEach(p => {
            if (p.name && p.phone) {
                const cp = p.phone.toString().replace(/\D/g, '');
                if (cp && !db.participants.find(e => e.phone === cp)) {
                    db.participants.push({ name: p.name, phone: cp });
                    addedCount++;
                }
            }
        });
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
        res.json({ success: true, added: addedCount });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/participants/all', (req, res) => {
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    db.participants = [];
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    res.json({ success: true });
});

app.post('/send-bulk', async (req, res) => {
    const { message } = req.body;
    if (clientStatus !== 'CONNECTED') return res.status(400).json({ error: 'WhatsApp disconnected' });
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    res.json({ success: true, count: db.participants.length });
    for (const p of db.participants) {
        try {
            await client.sendMessage(`${p.phone}@c.us`, message.replace('{nome}', p.name));
            await new Promise(r => setTimeout(r, Math.floor(Math.random() * 60000) + 60000));
        } catch (e) { console.error(e); }
    }
});

// Rota catch-all para o SPA (React)
app.get(/.*/, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
