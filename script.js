const languages = {
    en: "English",
    te: "Telugu",
    hi: "Hindi",
    ta: "Tamil",
    kn: "Kannada",
    ml: "Malayalam",
    mr: "Marathi",
    gu: "Gujarati",
    bn: "Bengali",
    pa: "Punjabi",
    ur: "Urdu",
    fr: "French",
    de: "German",
    es: "Spanish",
    it: "Italian",
    pt: "Portuguese",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    ar: "Arabic",
    ru: "Russian"
};

const sourceLang = document.getElementById("sourceLang");
const targetLang = document.getElementById("targetLang");
const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const charCount = document.getElementById("charCount");
const historyList = document.getElementById("historyList");
const loading = document.getElementById("loading");
const themeBtn = document.getElementById("themeBtn");

/* Populate Languages */

for (const code in languages) {

    const option1 = document.createElement("option");
    option1.value = code;
    option1.textContent = languages[code];
    sourceLang.appendChild(option1);

    const option2 = document.createElement("option");
    option2.value = code;
    option2.textContent = languages[code];
    targetLang.appendChild(option2);
}

sourceLang.value = "en";
targetLang.value = "te";

/* Character Counter + Auto Translate */

let timer;

inputText.addEventListener("input", () => {

    charCount.textContent = inputText.value.length;

    clearTimeout(timer);

    if (!inputText.value.trim()) {
        outputText.value = "";
        return;
    }

    timer = setTimeout(() => {
        translateText();
    }, 500);
});

sourceLang.addEventListener("change", translateText);
targetLang.addEventListener("change", translateText);

/* Translation */



       

    
   async function translateText() {

    const text = inputText.value.trim();

    if (!text) {
        outputText.value = "";
        return;
    }

    try {

        const response = await fetch(
            `/legacy-script-not-used?q=${encodeURIComponent(text)}&langpair=${sourceLang.value}|${targetLang.value}`
        );

        const data = await response.json();

        outputText.value =
            data.responseData.translatedText;

        addHistory(text, outputText.value);

    } catch (error) {

        console.error(error);
        outputText.value = "Translation failed";
    }
}



/* Swap Languages */

function swapLanguages() {

    const tempLang = sourceLang.value;
    sourceLang.value = targetLang.value;
    targetLang.value = tempLang;

    const tempText = inputText.value;
    inputText.value = outputText.value;
    outputText.value = tempText;

    translateText();
}

/* Copy */

function copyText() {

    if (!outputText.value) {
        alert("Nothing to copy");
        return;
    }

    navigator.clipboard.writeText(outputText.value);

    alert("Copied successfully!");
}

/* Clear */

function clearText() {

    inputText.value = "";
    outputText.value = "";

    charCount.textContent = "0";
}

/* History */

function addHistory(input, output) {

    const empty =
        historyList.querySelector(".history-item");

    if (
        empty &&
        empty.textContent.includes("No translations")
    ) {
        empty.remove();
    }

    const item =
        document.createElement("div");

    item.className =
        "history-item";

    item.innerHTML = `
        <strong>${input}</strong>
        <br><br>
        ${output}
    `;

    historyList.prepend(item);

    const items =
        historyList.querySelectorAll(".history-item");

    if (items.length > 10) {
        items[items.length - 1].remove();
    }
}

/* Speak */



    

        
    
    
function speakText() {

    const text = outputText.value.trim();

    if (!text) return;

    speechSynthesis.cancel();

    const utterance =
        new SpeechSynthesisUtterance(text);

    const voices =
        speechSynthesis.getVoices();

    let voice =
        voices.find(v =>
            v.lang.startsWith(targetLang.value)
        );

    if (voice) {
        utterance.voice = voice;
    }

    utterance.rate = 1;
    utterance.pitch = 1;

    speechSynthesis.speak(utterance);
}



/* Load Voices */

window.speechSynthesis.onvoiceschanged =
    () => {
        speechSynthesis.getVoices();
    };

/* Dark Mode */

themeBtn.addEventListener("click", () => {

    document.body.classList.toggle("dark");

    if (
        document.body.classList.contains("dark")
    ) {

        themeBtn.innerHTML = "☀️";

        localStorage.setItem(
            "theme",
            "dark"
        );

    } else {

        themeBtn.innerHTML = "🌙";

        localStorage.setItem(
            "theme",
            "light"
        );
    }
});

/* Restore Theme */

if (
    localStorage.getItem("theme")
    === "dark"
) {

    document.body.classList.add("dark");

    themeBtn.innerHTML = "☀️";
}

function clearHistory() {

    historyList.innerHTML = `
        <div class="history-item">
            No translations yet
        </div>
    `;
}
