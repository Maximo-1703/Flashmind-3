// ─── CONFIGURACIÓN DE GEMINI API ───
const GEMINI_API_KEY = "AIzaSyCt4lSAPH1F4hm9VabAhYPmNvEzP4-x7iw"; 
const GEMINI_MODEL = "gemini-1.5-flash"; 

// Prompt Base extraído directamente de prompts/prompt.txt
const PROMPT_BASE = `Genera 2 preguntas de opcion múltiple.

Devuelve SOLO formato JSON valido y sin markdowns usando EXACTAMENTE esta estructura:
{
  "preguntas": [
    {
      "pregunta": "Texto de la pregunta",
      "opciones": [
        "Opción A",
        "Opción B",
        "Opción C",
        "Opción D"
      ],
      "respuesta_correcta": "Opción correcta"
    }
  ]
}`;

// ─── ELEMENTOS DEL DOM (Se declaran una sola vez) ───
const chatBox = document.getElementById("chatBox") || document.querySelector(".chat-window");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");

// ─── LÓGICA PRINCIPAL DEL CHAT (Amarrada a window para asegurar el onclick del HTML) ───
window.handleSendMessage = async function() {
    if (!userInput || !chatBox) return;

    const text = userInput.value.trim();
    if (!text) return; // Si el usuario no ha escrito nada, no hacemos nada

    console.log("🔥 ¡BOTÓN CONECTADO CON ÉXITO! Procesando texto:", text);

    // 1. Pintar el mensaje del usuario en la pantalla
    appendMessage("user", text);
    userInput.value = ""; // Limpiamos el cuadro para que pueda volver a escribir

    // 2. Mostrar animación de carga (tres puntitos escribiendo)
    const typingIndicator = appendTyping();

    try {
        // 3. Realizar la petición HTTP POST a la API de Gemini
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: `${PROMPT_BASE}\n\nContenido de estudio proporcionado por el usuario:\n${text}`
                    }]
                }]
            })
        });

        if (!response.ok) {
            throw new Error(`Error en la API de Gemini: ${response.statusText}`);
        }

        const data = await response.json();
        
        // Remover el indicador de carga
        if (typingIndicator) typingIndicator.remove();

        // 4. Extraer el texto crudo devuelto por Gemini
        const aiResponseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!aiResponseText) {
            throw new Error("La IA no devolvió una respuesta válida.");
        }

        // 5. Procesar e intentar renderizar el resultado
        try {
            // Limpiamos posibles residuos de markdown de la IA como ```json ... ``` por si acaso
            const cleanJsonString = aiResponseText.replace(/```json|```/g, "").trim();
            const quizData = JSON.parse(cleanJsonString);
            
            // Si es un JSON de preguntas válido, lo pintamos de manera interactiva en el chat
            renderQuizCard(quizData);
        } catch (jsonError) {
            // Si la IA respondió con texto normal en vez de JSON, lo mostramos como mensaje simple
            appendMessage("ai", aiResponseText);
        }

    } catch (error) {
        console.error("Error al consultar Gemini:", error);
        if (typingIndicator) typingIndicator.remove();
        appendMessage("ai", "⚠️ Lo siento, ocurrió un error al procesar tu solicitud con el tutor de IA.");
    }
}

// ─── HELPERS PARA RENDERIZAR LA INTERFAZ DE CHAT ───

function appendMessage(role, text) {
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    
    div.style.marginBottom = "15px";
    div.style.display = "flex";
    div.style.gap = "10px";
    div.style.justifyContent = role === "user" ? "flex-end" : "flex-start";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.style.padding = "12px 16px";
    bubble.style.borderRadius = "12px";
    bubble.style.maxWidth = "70%";
    bubble.style.fontSize = "14px";
    bubble.style.lineHeight = "1.4";
    
    if (role === "user") {
        bubble.style.background = "var(--blue-ia)";
        bubble.style.color = "white";
    } else {
        bubble.style.background = "rgba(255, 255, 255, 0.05)";
        bubble.style.border = "1px solid var(--glass-border)";
        bubble.style.color = "var(--text)";
    }

    bubble.innerHTML = text.replace(/\n/g, "<br>");
    div.appendChild(bubble);
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
    return div;
}

function appendTyping() {
    const div = document.createElement("div");
    div.className = "msg ai typing-indicator";
    div.style.marginBottom = "15px";
    
    const bubble = document.createElement("div");
    bubble.style.padding = "12px 16px";
    bubble.style.borderRadius = "12px";
    bubble.style.background = "rgba(255, 255, 255, 0.05)";
    bubble.style.color = "rgba(255,255,255,0.5)";
    bubble.style.fontSize = "13px";
    bubble.innerText = "✦ Pensando y estructurando preguntas...";
    
    div.appendChild(bubble);
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
    return div;
}

// Transforma el JSON generado por Gemini en un cuestionario visual interactivo en pantalla
function renderQuizCard(quizData) {
    if (!quizData.preguntas || !Array.isArray(quizData.preguntas)) return;

    const cardDiv = document.createElement("div");
    cardDiv.style.background = "var(--glass)";
    cardDiv.style.backdropFilter = "blur(10px)";
    cardDiv.style.border = "1px solid var(--glass-border)";
    cardDiv.style.borderRadius = "16px";
    cardDiv.style.padding = "25px";
    cardDiv.style.marginBottom = "20px";
    cardDiv.style.maxWidth = "600px";
    cardDiv.style.width = "100%";

    let htmlContent = `<h3 style="color: var(--yellow-usm); font-family: 'Space Mono', monospace; margin-bottom: 15px; font-size: 16px;">✦ Quiz de Estudio Generado</h3>`;

    quizData.preguntas.forEach((p, index) => {
        htmlContent += `
            <div class="quiz-block" style="margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 15px;">
                <p style="font-weight: 700; margin-bottom: 12px; font-size: 14.5px; color: #fff;">${index + 1}. ${p.pregunta}</p>
                <div style="display: flex; flex-direction: column; gap: 8px;">
        `;
        
        p.opciones.forEach(opcion => {
            // Limpiamos comillas para que no rompan el string del onclick de HTML
            const opcionLimpia = opcion.replace(/"/g, '&quot;').replace(/'/g, "\\'");
            const correctaLimpia = p.respuesta_correcta.replace(/"/g, '&quot;').replace(/'/g, "\\'");

            htmlContent += `
                <button class="quiz-option-btn" 
                        onclick="window.checkQuizAnswer(this, '${opcionLimpia}', '${correctaLimpia}')"
                        style="text-align: left; padding: 12px 15px; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 8px; color: white; cursor: pointer; transition: all 0.2s; font-family: 'DM Sans', sans-serif; font-size: 13.5px;">
                    ${opcion}
                </button>
            `;
        });

        htmlContent += `</div></div>`;
    });

    cardDiv.innerHTML = htmlContent;
    chatBox.appendChild(cardDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

// ─── FUNCIÓN GLOBAL QUE VALIDA LA RESPUESTA AL HACER CLIC ───
window.checkQuizAnswer = function(btn, selected, correct) {
    const parentContainer = btn.parentElement;
    const siblingButtons = parentContainer.querySelectorAll(".quiz-option-btn");
    
    // Deshabilitamos todos los botones de la pregunta actual para que no cambie la opción elegida
    siblingButtons.forEach(b => {
        b.disabled = true;
        b.style.cursor = "not-allowed";
        b.style.opacity = "0.6";
    });

    // Restauramos la opacidad total solo al botón que presionó el usuario para que destaque
    btn.style.opacity = "1";

    const selText = selected.trim();
    const corText = correct.trim();

    if (selText === corText) {
        // Si acertó: Pintamos verde brillante
        btn.style.background = "#2ec4b6"; 
        btn.style.borderColor = "#2ec4b6";
        btn.style.color = "white";
        btn.style.fontWeight = "bold";
        btn.innerHTML += "  (¡Correcto! ✨)";
    } else {
        // Si falló: Pintamos el botón presionado en rojo
        btn.style.background = "#c84b4b"; 
        btn.style.borderColor = "#c84b4b";
        btn.style.color = "white";
        btn.style.fontWeight = "bold";
        btn.innerHTML += "  (Incorrecto ❌)";
        
        // Buscamos el botón que tenía la respuesta correcta y lo iluminamos suavemente en verde
        siblingButtons.forEach(b => {
            const cleanBtnText = b.innerText.replace("  (Incorrecto ❌)", "").trim();
            if (cleanBtnText === corText) {
                b.style.opacity = "1";
                b.style.background = "rgba(46, 196, 182, 0.25)";
                b.style.borderColor = "#2ec4b6";
                b.style.color = "#2ec4b6";
            }
        });
    }
};

// ─── RESPALDO DE EVENT LISTENERS TRADICIONALES (Por si acaso fallan los del HTML) ───
if (sendBtn) {
    sendBtn.addEventListener("click", window.handleSendMessage);
}
if (userInput) {
    userInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            window.handleSendMessage();
        }
    });
}