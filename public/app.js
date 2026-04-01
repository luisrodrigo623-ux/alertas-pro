async function enviar() {
    const data = {
        nombre: nombre.value,
        area: area.value,
        tipo: tipo.value,
        descripcion: descripcion.value
    };

    await fetch("/alerta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    });

    msg.innerText = "✅ Enviado";
}

async function cargar() {
    const res = await fetch("/alertas");
    const data = await res.json();

    lista.innerHTML = data.map(a => `
    <div class="card ${a.estado}">
        <b>#${a.id}</b> - ${a.area}
        <p>${a.descripcion}</p>
        <p>⚠️ ${a.urgencia}</p>
        
        ${a.estado === "pendiente"
            ? `<button onclick="tomar(${a.id})">Tomar</button>`
            : ""
        }

        ${a.estado === "proceso"
            ? `<button onclick="finalizar(${a.id})">Finalizar</button>`
            : ""
        }
    </div>
    `).join("");
}

async function tomar(id) {
    const tecnico = prompt("Tu nombre:");
    await fetch(`/tomar/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tecnico })
    });
    cargar();
}

async function finalizar(id) {
    await fetch(`/finalizar/${id}`, { method: "POST" });
    cargar();
}