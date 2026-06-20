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

const aiLanguageCodes = {
    en: "eng_Latn",
    te: "tel_Telu",
    hi: "hin_Deva",
    ta: "tam_Taml",
    kn: "kan_Knda",
    ml: "mal_Mlym",
    mr: "mar_Deva",
    gu: "guj_Gujr",
    bn: "ben_Beng",
    pa: "pan_Guru",
    ur: "urd_Arab",
    fr: "fra_Latn",
    de: "deu_Latn",
    es: "spa_Latn",
    it: "ita_Latn",
    pt: "por_Latn",
    ja: "jpn_Jpan",
    ko: "kor_Hang",
    zh: "zho_Hans",
    ar: "arb_Arab",
    ru: "rus_Cyrl"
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
let transformersPipelinePromise;
const nativeTranslators = new Map();

const transformersSources = [
    "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2",
    "https://unpkg.com/@xenova/transformers@2.17.2",
    "https://esm.sh/@xenova/transformers@2.17.2"
];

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

async function getNativeAiTranslator() {
    const cacheKey = `${sourceLang.value}:${targetLang.value}`;

    if (nativeTranslators.has(cacheKey)) {
        return nativeTranslators.get(cacheKey);
    }

    if ("Translator" in window && typeof window.Translator.create === "function") {
        const translator = await window.Translator.create({
            sourceLanguage: sourceLang.value,
            targetLanguage: targetLang.value
        });

        nativeTranslators.set(cacheKey, translator);
        return translator;
    }

    if ("translation" in window && typeof window.translation.createTranslator === "function") {
        const translator = await window.translation.createTranslator({
            sourceLanguage: sourceLang.value,
            targetLanguage: targetLang.value
        });

        nativeTranslators.set(cacheKey, translator);
        return translator;
    }

    return null;
}

async function translateWithNativeAi(text) {
    const translator = await getNativeAiTranslator();

    if (!translator) {
        return "";
    }

    return translator.translate(text);
}

async function getTransformersPipeline() {
    if (transformersPipelinePromise) {
        return transformersPipelinePromise;
    }

    transformersPipelinePromise = (async () => {
        let lastError;

        for (const source of transformersSources) {
            try {
                const transformers = await import(source);
                transformers.env.allowLocalModels = false;
                return transformers.pipeline;
            } catch (error) {
                lastError = error;
                console.warn(`Could not load AI library from ${source}`, error);
            }
        }

        throw lastError || new Error("Could not load the AI library");
    })();

    return transformersPipelinePromise;
}

async function translateWithDownloadedAi(text) {
    outputText.value = "Downloading AI translation model. This can take a few minutes the first time...";

    const pipeline = await getTransformersPipeline();
    const translator = await pipeline("translation", "Xenova/nllb-200-distilled-600M");
    const result = await translator(text, {
        src_lang: aiLanguageCodes[sourceLang.value],
        tgt_lang: aiLanguageCodes[targetLang.value]
    });

    return result?.[0]?.translation_text?.trim() || "";
}

async function getTranslation(text, signal) {
    if (signal.aborted) {
        throw new DOMException("Translation cancelled", "AbortError");
    }

    let translatedText = await translateWithNativeAi(text);

    if (!translatedText) {
        if (signal.aborted) {
            throw new DOMException("Translation cancelled", "AbortError");
        }

        translatedText = await translateWithDownloadedAi(text);
    }

    if (!translatedText) {
        throw new Error("The AI model did not return a translation");
    }

    return translatedText;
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

    translateTimer = window.setTimeout(translateText, 600);
}

function getUserFriendlyError(error) {
    const message = String(error?.message || error || "");

    if (message.toLowerCase().includes("failed to fetch")) {
        return "The free AI model could not be downloaded. Check your internet connection, disable VPN/ad blocker if it blocks CDN files, then refresh and try again.";
    }

    if (message.toLowerCase().includes("could not load")) {
        return "The browser could not load the free AI library. Please run this app from http://127.0.0.1:8000 and make sure CDN access is not blocked.";
    }

    return message || "AI translation failed. Please try again.";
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

window.swapLanguages = swapLanguages;
window.copyText = copyText;
window.speakText = speakText;
window.clearText = clearText;
window.clearHistory = clearHistory;
