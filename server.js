const express = require("express");
const fs = require("fs");
const bodyParser = require("body-parser");
const cors = require("cors");
const axios = require("axios");

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

const FILE = "data.json";

// 🔐 TELEGRAM
const TOKEN = process.env.TOKEN;
const CHAT_ID = process.env.CHAT_ID;

// crear archivo si no existe
if (!fs.existsSync(FILE)) {
    fs.writeFileSync(FILE, JSON.stringify([]));
}

// 🧠 función urgencia
function calcularUrgencia(texto) {
    texto = (texto || "").toLowerCase();

    if (texto.includes("no hay internet")) return 5;
    if (texto.includes("caido")) return 5;
    if (texto.includes("no funciona")) return 4;
    if (texto.includes("lento")) return 3;

    return 2;
}

// 🚨 NUEVA ALERTA
app.post("/alerta", async (req, res) => {
    const data = JSON.parse(fs.readFileSync(FILE));

    const id = data.length + 1;
    const urgencia = calcularUrgencia(req.body.descripcion);

    const alerta = {
        id,
        nombre: req.body.nombre || "Anónimo",
        area: req.body.area,
        tipo: req.body.tipo,
        descripcion: req.body.descripcion,
        urgencia,
        estado: "pendiente",
        tecnico: null,
        inicio: null,
        fin: null,
        fecha: new Date().toLocaleString()
    };

    data.push(alerta);
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));

    const mensaje = `
🚨 ALERTA #${id}

👤 ${alerta.nombre}
📍 ${alerta.area}
🛠 ${alerta.tipo}

📝 ${alerta.descripcion}

⚠️ Urgencia: ${urgencia}
🕒 ${alerta.fecha}
`;

    try {
        await axios.post(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
            chat_id: CHAT_ID,
            text: mensaje,
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: "👨‍💻 Tomar", callback_data: `tomar_${id}` },
                        { text: "✅ Finalizar", callback_data: `finalizar_${id}` }
                    ]
                ]
            }
        });

        console.log("✅ TELEGRAM ENVIADO");

    } catch (error) {
        console.log("❌ ERROR TELEGRAM:");
        console.log(error.response?.data || error.message);
    }

    res.json({ ok: true });
});

// 📊 OBTENER ALERTAS
app.get("/alertas", (req, res) => {
    const data = JSON.parse(fs.readFileSync(FILE));
    res.json(data);
});

// 👨‍💻 TOMAR DESDE WEB
app.post("/tomar/:id", (req, res) => {
    let data = JSON.parse(fs.readFileSync(FILE));

    data = data.map(a => {
        if (a.id == req.params.id) {
            a.estado = "proceso";
            a.tecnico = req.body.tecnico;
            a.inicio = new Date().toLocaleString();
        }
        return a;
    });

    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
    res.json({ ok: true });
});

// ✅ FINALIZAR DESDE WEB
app.post("/finalizar/:id", (req, res) => {
    let data = JSON.parse(fs.readFileSync(FILE));

    data = data.map(a => {
        if (a.id == req.params.id) {
            a.estado = "finalizado";
            a.fin = new Date().toLocaleString();
        }
        return a;
    });

    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
    res.json({ ok: true });
});

// 🤖 WEBHOOK TELEGRAM (BOTONES)
app.post("/telegram", async (req, res) => {
    console.log("📩 TELEGRAM UPDATE:", JSON.stringify(req.body, null, 2));

    try {
        const data = req.body;

        if (data.callback_query) {
            const action = data.callback_query.data;
            const chatId = data.callback_query.message.chat.id;

            let alertas = JSON.parse(fs.readFileSync(FILE));

            if (action.startsWith("tomar_")) {
                const id = action.split("_")[1];

                alertas = alertas.map(a => {
                    if (a.id == id) {
                        a.estado = "proceso";
                        a.tecnico = "Telegram";
                        a.inicio = new Date().toLocaleString();
                    }
                    return a;
                });

                fs.writeFileSync(FILE, JSON.stringify(alertas, null, 2));

                // 🔥 RESPUESTA AL BOTÓN
                await axios.post(`https://api.telegram.org/bot${TOKEN}/answerCallbackQuery`, {
                    callback_query_id: data.callback_query.id
                });

                await axios.post(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
                    chat_id: chatId,
                    text: `👨‍💻 Alerta #${id} tomada`
                });
            }

            if (action.startsWith("finalizar_")) {
                const id = action.split("_")[1];

                alertas = alertas.map(a => {
                    if (a.id == id) {
                        a.estado = "finalizado";
                        a.fin = new Date().toLocaleString();
                    }
                    return a;
                });

                fs.writeFileSync(FILE, JSON.stringify(alertas, null, 2));

                await axios.post(`https://api.telegram.org/bot${TOKEN}/answerCallbackQuery`, {
                    callback_query_id: data.callback_query.id
                });

                await axios.post(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
                    chat_id: chatId,
                    text: `✅ Alerta #${id} finalizada`
                });
            }
        }

        res.sendStatus(200);

    } catch (err) {
        console.log("❌ ERROR WEBHOOK:", err.message);
        res.sendStatus(500);
    }
});

// 🚀 INICIAR SERVIDOR
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("🚀 Servidor en puerto", PORT);
});
