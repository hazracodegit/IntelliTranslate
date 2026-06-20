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

const googleLanguageCodes = {
    zh: "zh-CN"
};

const myMemoryLanguageCodes = {
    zh: "zh-CN"
};

const sourceLang = document.getElementById("sourceLang");
const targetLang = document.getElementById("targetLang");
const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const charCount = document.getElementById("charCount");
const historyList = document.getElementById("historyList");
const loading = document.getElementById("loading");
const themeBtn = document.getElementById("themeBtn");
const toast = document.getElementById("toast");

let translateTimer;
let activeController;
let latestRequestId = 0;

function getGoogleCode(code) {
    return googleLanguageCodes[code] || code;
}

function getMyMemoryCode(code) {
    return myMemoryLanguageCodes[code] || code;
}

function populateLanguages() {
    Object.entries(languages).forEach(([code, name]) => {
        sourceLang.appendChild(new Option(name, code));
        targetLang.appendChild(new Option(name, code));
    });

    sourceLang.value = "en";
    targetLang.value = "te";
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    window.setTimeout(() => {
        toast.classList.remove("show");
    }, 2200);
}

function setLoading(isLoading) {
    loading.style.display = isLoading ? "flex" : "none";
}

function setThemeIcon() {
    themeBtn.textContent = document.body.classList.contains("dark")
        ? "\u2600\ufe0f"
        : "\ud83c\udf19";
}

async function translateWithGoogle(text, signal) {
    const params = new URLSearchParams({
        client: "gtx",
        sl: getGoogleCode(sourceLang.value),
        tl: getGoogleCode(targetLang.value),
        dt: "t",
        q: text
    });

    const response = await fetch(
        `https://translate.googleapis.com/translate_a/single?${params.toString()}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(`Google Translate returned ${response.status}`);
    }

    const data = await response.json();
    const translatedText = Array.isArray(data?.[0])
        ? data[0].map((part) => part?.[0] || "").join("").trim()
        : "";

    if (!translatedText) {
        throw new Error("Google Translate returned an empty result");
    }

    return translatedText;
}

async function translateWithMyMemory(text, signal) {
    const params = new URLSearchParams({
        q: text,
        langpair: `${getMyMemoryCode(sourceLang.value)}|${getMyMemoryCode(targetLang.value)}`
    });

    const response = await fetch(
        `https://api.mymemory.translated.net/get?${params.toString()}`,
        { signal }
    );

    if (!response.ok) {
        throw new Error(`MyMemory returned ${response.status}`);
    }

    const data = await response.json();
    const translatedText = data?.responseData?.translatedText?.trim();

    if (!translatedText || data?.responseStatus >= 400) {
        throw new Error(data?.responseDetails || "MyMemory returned an empty result");
    }

    return translatedText;
}

async function getTranslation(text, signal) {
    try {
        return await translateWithGoogle(text, signal);
    } catch (googleError) {
        if (googleError.name === "AbortError") {
            throw googleError;
        }

        console.warn("Google Translate failed, trying fallback.", googleError);
        return translateWithMyMemory(text, signal);
    }
}

async function translateText() {
    const text = inputText.value.trim();

    clearTimeout(translateTimer);

    if (activeController) {
        activeController.abort();
    }

    if (!text) {
        outputText.value = "";
        setLoading(false);
        return;
    }

    if (sourceLang.value === targetLang.value) {
        outputText.value = text;
        addHistory(text, text);
        return;
    }

    activeController = new AbortController();
    const requestId = ++latestRequestId;

    outputText.value = "";
    setLoading(true);

    try {
        const translatedText = await getTranslation(text, activeController.signal);

        if (requestId !== latestRequestId) {
            return;
        }

        outputText.value = translatedText;
        addHistory(text, translatedText);
    } catch (error) {
        if (error.name === "AbortError") {
            return;
        }

        console.error(error);
        outputText.value = getUserFriendlyError(error);
    } finally {
        if (requestId === latestRequestId) {
            setLoading(false);
        }
    }
}

function scheduleTranslation() {
    charCount.textContent = inputText.value.length;
    clearTimeout(translateTimer);

    if (!inputText.value.trim()) {
        outputText.value = "";
        setLoading(false);
        return;
    }

    translateTimer = window.setTimeout(translateText, 500);
}

function getUserFriendlyError(error) {
    const message = String(error?.message || error || "");

    if (message.toLowerCase().includes("failed to fetch")) {
        return "Translation failed because the browser could not reach the translation service. Check internet access, VPN, ad blocker, or firewall settings.";
    }

    return message || "Translation failed. Please try again.";
}

function addHistory(input, output) {
    const empty = historyList.querySelector(".history-item");

    if (empty && empty.textContent.includes("No translations")) {
        empty.remove();
    }

    const firstItem = historyList.querySelector(".history-item");

    if (firstItem?.dataset.input === input && firstItem?.dataset.output === output) {
        return;
    }

    const item = document.createElement("div");
    const source = document.createElement("strong");
    const translation = document.createElement("p");

    item.className = "history-item";
    item.dataset.input = input;
    item.dataset.output = output;
    source.textContent = input;
    translation.textContent = output;

    item.append(source, document.createElement("br"), document.createElement("br"), translation);
    historyList.prepend(item);

    const items = historyList.querySelectorAll(".history-item");

    if (items.length > 10) {
        items[items.length - 1].remove();
    }
}

function swapLanguages() {
    const tempLang = sourceLang.value;
    sourceLang.value = targetLang.value;
    targetLang.value = tempLang;

    const tempText = inputText.value;
    inputText.value = outputText.value;
    outputText.value = tempText;
    charCount.textContent = inputText.value.length;

    translateText();
}

async function copyText() {
    if (!outputText.value.trim()) {
        showToast("Nothing to copy");
        return;
    }

    try {
        await navigator.clipboard.writeText(outputText.value);
        showToast("Copied successfully");
    } catch (error) {
        console.error(error);
        showToast("Copy failed");
    }
}

function speakText() {
    const text = outputText.value.trim();

    if (!text) {
        showToast("Nothing to speak");
        return;
    }

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang.startsWith(targetLang.value));

    if (voice) {
        utterance.voice = voice;
    }

    utterance.lang = targetLang.value;
    utterance.rate = 1;
    utterance.pitch = 1;

    speechSynthesis.speak(utterance);
}

function clearText() {
    clearTimeout(translateTimer);

    if (activeController) {
        activeController.abort();
    }

    inputText.value = "";
    outputText.value = "";
    charCount.textContent = "0";
    setLoading(false);
}

function clearHistory() {
    historyList.innerHTML = `
        <div class="history-item">
            No translations yet
        </div>
    `;
}

inputText.addEventListener("input", scheduleTranslation);
sourceLang.addEventListener("change", translateText);
targetLang.addEventListener("change", translateText);

window.speechSynthesis.onvoiceschanged = () => {
    speechSynthesis.getVoices();
};

themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem(
        "theme",
        document.body.classList.contains("dark") ? "dark" : "light"
    );
    setThemeIcon();
});

if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark");
}

populateLanguages();
setThemeIcon();
