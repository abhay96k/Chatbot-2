/* CampusAI — Orbit Voice Chat Studio UI + College/Personal Hybrid Backend Integration
 * Modes .............. College Assistant (FAQ + Gemini RAG) / Personal Assistant (Gemini)
 * Voice input ........ Web Speech API (SpeechRecognition) + Full-Screen Voice Chat Studio
 * Read replies aloud . Web Speech API (speechSynthesis)
 * Languages .......... English, Kannada, Hindi, Marathi
 * History ............ stored on the server (SQLite), listed in the slide-over drawer
 */
(function () {
  "use strict";

  // ------------------------------------------------------------ UI text in every language
  const UI = {
    en: {
      sub: "Student & Personal Assistant", newChat: "New chat",
      historyCollege: "College Recent", historyPersonal: "Personal Recent",
      noCollegeHistory: "No college chats yet.", noPersonalHistory: "No personal chats yet.",
      language: "Language", modeCollege: "College", modePersonal: "Personal",
      modeStatusCollege: "College Assistant", modeStatusPersonal: "Personal Assistant",
      placeholderCollege: "Ask CampusAI", placeholderPersonal: "Ask Personal AI",
      clear: "Clear chat", download: "Download",
      speakOn: "Read aloud: on", speakOff: "Read aloud: off",
      welcomeKicker: "Hi, I'm CampusAI!",
      welcomeCollegeL1: "What are we", welcomeCollegeL2: "studying today?",
      welcomePersonalL1: "How can I", welcomePersonalL2: "help you today?",
      listening: "Listening…", thinking: "Thinking…", speaking: "Speaking…",
      voiceMuted: "Microphone muted",
      thinkingBubble: "Thinking through your question…",
      yourQuestion: "Your question", answerLabel: "Answer",
      copy: "Copy", copied: "Copied", readAloud: "Read aloud",
      talkWith: "Talk with CampusAI", startVoice: "Start voice studio",
      hintCollege: "College FAQ", hintPersonal: "Personal AI",
      confirmClear: "Clear all messages in this chat?", cleared: "Chat cleared.",
      emptyDownload: "This chat is empty, so there is nothing to download.", downloaded: "Transcript downloaded.",
      noVoice: "Voice input is not supported in this browser. Try Chrome, Edge or Safari.",
      micDenied: "Microphone access was blocked. Allow the microphone in browser settings.",
      noSpeech: "I did not hear anything. Tap the mic and try again.",
      voiceLang: "Browser cannot recognise speech in this language. Try typing instead.",
      voiceError: "Voice input failed. Check your connection and try again.",
      serverError: "Could not reach the server. Make sure the app is running.", newTitle: "CampusAI",
      deleteChat: "Delete this chat", confirmDelete: "Delete this chat permanently?"
    },
    kn: {
      sub: "ವಿದ್ಯಾರ್ಥಿ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯಕ", newChat: "ಹೊಸ ಚಾಟ್",
      historyCollege: "ಕಾಲೇಜು ಇತ್ತೀಚಿನದು", historyPersonal: "ವೈಯಕ್ತಿಕ ಇತ್ತೀಚಿನದು",
      noCollegeHistory: "ಇನ್ನೂ ಕಾಲೇಜು ಚಾಟ್‌ಗಳಿಲ್ಲ", noPersonalHistory: "ಇನ್ನೂ ವೈಯಕ್ತಿಕ ಚಾಟ್‌ಗಳಿಲ್ಲ",
      language: "ಭಾಷೆ", modeCollege: "ಕಾಲೇಜು", modePersonal: "ವೈಯಕ್ತಿಕ",
      modeStatusCollege: "ಕಾಲೇಜು ಸಹಾಯಕ", modeStatusPersonal: "ವೈಯಕ್ತಿಕ ಸಹಾಯಕ",
      placeholderCollege: "CampusAI ಅನ್ನು ಕೇಳಿ", placeholderPersonal: "ವೈಯಕ್ತಿಕ AI ಅನ್ನು ಕೇಳಿ",
      clear: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಿ", download: "ಡೌನ್‌ಲೋಡ್",
      speakOn: "ಓದಿ ಹೇಳು: ಆನ್", speakOff: "ಓದಿ ಹೇಳು: ಆಫ್",
      welcomeKicker: "ನಮಸ್ಕಾರ, ನಾನು CampusAI!",
      welcomeCollegeL1: "ಇಂದು ನಾವು ಏನು", welcomeCollegeL2: "ಕಲಿಯೋಣ?",
      welcomePersonalL1: "ನಾನು ನಿಮಗೆ ಹೇಗೆ", welcomePersonalL2: "ಸಹಾಯ ಮಾಡಲಿ?",
      listening: "ಆಲಿಸುತ್ತಿದ್ದೇನೆ…", thinking: "ಆಲೋಚಿಸುತ್ತಿದ್ದೇನೆ…", speaking: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ…",
      voiceMuted: "ಮೈಕ್ರೊಫೋನ್ ಮ್ಯೂಟ್ ಆಗಿದೆ",
      thinkingBubble: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರ ಹುಡುಕುತ್ತಿದ್ದೇನೆ…",
      yourQuestion: "ನಿಮ್ಮ ಪ್ರಶ್ನೆ", answerLabel: "ಉತ್ತರ",
      copy: "ಕಾಪಿ", copied: "ಕಾಪಿ ಆಯಿತು", readAloud: "ಓದಿ ಹೇಳು",
      talkWith: "CampusAI ಜೊತೆ ಮಾತನಾಡಿ", startVoice: "ವಾಯ್ಸ್ ಸ್ಟುಡಿಯೋ ಪ್ರಾರಂಭಿಸಿ",
      hintCollege: "ಕಾಲೇಜು FAQ", hintPersonal: "ವೈಯಕ್ತಿಕ AI",
      confirmClear: "ಈ ಚಾಟ್‌ನ ಎಲ್ಲಾ ಸಂದೇಶಗಳನ್ನು ಅಳಿಸಬೇಕೆ?", cleared: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಲಾಗಿದೆ.",
      emptyDownload: "ಈ ಚಾಟ್ ಖಾಲಿಯಾಗಿದೆ, ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಏನೂ ಇಲ್ಲ.", downloaded: "ಚಾಟ್ ಪ್ರತಿ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ.",
      noVoice: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.",
      micDenied: "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ.",
      noSpeech: "ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      voiceLang: "ಈ ಭಾಷೆಯ ಧ್ವನಿ ಗುರುತಿಸಲಾಗುತ್ತಿಲ್ಲ.",
      voiceError: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ವಿಫಲವಾಯಿತು.",
      serverError: "ಸರ್ವರ್ ತಲುಪಲಾಗಲಿಲ್ಲ.", newTitle: "CampusAI",
      deleteChat: "ಈ ಚಾಟ್ ಅಳಿಸಿ", confirmDelete: "ಈ ಚಾಟ್ ಅನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೆ?"
    },
    hi: {
      sub: "छात्र एवं व्यक्तिगत सहायक", newChat: "नई चैट",
      historyCollege: "कॉलेज चैट इतिहास", historyPersonal: "व्यक्तिगत चैट इतिहास",
      noCollegeHistory: "अभी कोई कॉलेज चैट नहीं", noPersonalHistory: "अभी कोई व्यक्तिगत चैट नहीं",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "व्यक्तिगत",
      modeStatusCollege: "कॉलेज सहायक", modeStatusPersonal: "व्यक्तिगत सहायक",
      placeholderCollege: "CampusAI से पूछें", placeholderPersonal: "पर्सनल AI से पूछें",
      clear: "चैट साफ़ करें", download: "डाउनलोड",
      speakOn: "पढ़कर सुनाएँ: चालू", speakOff: "पढ़कर सुनाएँ: बंद",
      welcomeKicker: "नमस्ते, मैं CampusAI हूँ!",
      welcomeCollegeL1: "आज हम क्या", welcomeCollegeL2: "पढ़ने वाले हैं?",
      welcomePersonalL1: "आज मैं आपकी", welcomePersonalL2: "क्या मदद करूँ?",
      listening: "सुन रहा हूँ…", thinking: "सोच रहा हूँ…", speaking: "बोल रहा हूँ…",
      voiceMuted: "माइक्रोफ़ोन म्यूट है",
      thinkingBubble: "आपके सवाल पर विचार कर रहा हूँ…",
      yourQuestion: "आपका प्रश्न", answerLabel: "उत्तर",
      copy: "कॉपी", copied: "कॉपी हुआ", readAloud: "सुनें",
      talkWith: "CampusAI से बात करें", startVoice: "वॉइस स्टूडियो शुरू करें",
      hintCollege: "कॉलेज FAQ", hintPersonal: "पर्सनल AI",
      confirmClear: "इस चैट के सभी संदेश हटाएँ?", cleared: "चैट साफ़ हो गई।",
      emptyDownload: "यह चैट खाली है, डाउनलोड करने के लिए कुछ नहीं है।", downloaded: "चैट ट्रांसक्रिप्ट डाउनलोड हो गया।",
      noVoice: "इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है।",
      micDenied: "माइक्रोफ़ोन की अनुमति रोकी गई है।",
      noSpeech: "कुछ सुनाई नहीं दिया। फिर कोशिश करें।",
      voiceLang: "यह ब्राउज़र इस भाषा की आवाज़ नहीं पहचान सकता।",
      voiceError: "वॉइस इनपुट विफल रहा।",
      serverError: "सर्वर तक नहीं पहुँच सके।", newTitle: "CampusAI",
      deleteChat: "यह चैट हटाएँ", confirmDelete: "क्या यह चैट हमेशा के लिए हटानी है?"
    },
    mr: {
      sub: "विद्यार्थी व वैयक्तिक सहाय्यक", newChat: "नवीन चॅट",
      historyCollege: "कॉलेज अलीकडील", historyPersonal: "वैयक्तिक अलीकडील",
      noCollegeHistory: "अजून कॉलेज चॅट नाहीत", noPersonalHistory: "अजून वैयक्तिक चॅट नाहीत",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "वैयक्तिक",
      modeStatusCollege: "कॉलेज सहाय्यक", modeStatusPersonal: "वैयक्तिक सहाय्यक",
      placeholderCollege: "CampusAI ला विचारा", placeholderPersonal: "पर्सनल AI ला विचारा",
      clear: "चॅट साफ करा", download: "डाउनलोड",
      speakOn: "वाचून दाखवा: चालू", speakOff: "वाचून दाखवा: बंद",
      welcomeKicker: "नमस्कार, मी CampusAI आहे!",
      welcomeCollegeL1: "आज आपण काय", welcomeCollegeL2: "अभ्यासणार आहोत?",
      welcomePersonalL1: "आज मी तुम्हाला", welcomePersonalL2: "कशी मदत करू?",
      listening: "ऐकत आहे…", thinking: "विचार करत आहे…", speaking: "बोलत आहे…",
      voiceMuted: "मायक्रोफोन म्यूट आहे",
      thinkingBubble: "तुमच्या प्रश्नाचे उत्तर शोधत आहे…",
      yourQuestion: "तुमचा प्रश्न", answerLabel: "उत्तर",
      copy: "कॉपी", copied: "कॉपी केले", readAloud: "ऐका",
      talkWith: "CampusAI शी बोला", startVoice: "व्हॉइस स्टुडिओ सुरू करा",
      hintCollege: "कॉलेज FAQ", hintPersonal: "पर्सनल AI",
      confirmClear: "या चॅटमधील सर्व संदेश काढायचे?", cleared: "चॅट साफ केली.",
      emptyDownload: "ही चॅट रिकामी आहे, डाउनलोड करण्यासाठी काही नाही.", downloaded: "चॅट ट्रान्सक्रिप्ट डाउनलोड झाले.",
      noVoice: "या ब्राउझरमध्ये व्हॉइस इनपुट समर्थित नाही.",
      micDenied: "मायक्रोफोनची परवानगी नाकारली आहे.",
      noSpeech: "काही ऐकू आले नाही. पुन्हा प्रयत्न करा.",
      voiceLang: "या भाषेतील आवाज ओळखता येत नाही.",
      voiceError: "व्हॉइस इनपुट अयशस्वी.",
      serverError: "सर्व्हरशी संपर्क होऊ शकला नाही.", newTitle: "CampusAI",
      deleteChat: "ही चॅट काढा", confirmDelete: "ही चॅट कायमची काढायची?"
    }
  };

  const STAR_SVG = `<svg class="star-mark" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 1c.6 5.6 4.4 10.4 11 11-6.6.6-10.4 5.4-11 11-.6-5.6-4.4-10.4-11-11 6.6-.6 10.4-5.4 11-11z" fill="currentColor"/></svg>`;

  // ------------------------------------------------------------ DOM refs
  const $ = (id) => document.getElementById(id);
  const el = {
    app: $("app"),
    menuBtn: $("menuBtn"),
    brandPillBtn: $("brandPillBtn"),
    chatTitle: $("chatTitle"),
    statusDot: $("statusDot"),
    modeStatusLabel: $("modeStatusLabel"),
    settingsBtn: $("settingsBtn"),
    settingsPopover: $("settingsPopover"),
    langSelect: $("langSelect"),
    langLabel: $("langLabel"),
    langChipBtn: $("langChipBtn"),
    themeChipBtn: $("themeChipBtn"),
    themeChipLabel: $("themeChipLabel"),
    themeBtn: $("themeBtn"),
    themeBtnLabel: $("themeBtnLabel"),
    themeColorMeta: $("themeColorMeta"),
    speakBtn: $("speakBtn"),
    speakBtnLabel: $("speakBtnLabel"),
    downloadBtn: $("downloadBtn"),
    downloadBtnLabel: $("downloadBtnLabel"),
    clearBtn: $("clearBtn"),
    clearBtnLabel: $("clearBtnLabel"),

    welcomeStage: $("welcomeStage"),
    orbCanvas: $("orbCanvas"),
    welcomeKicker: $("welcomeKicker"),
    welcomeLine1: $("welcomeLine1"),
    welcomeLine2: $("welcomeLine2"),

    messagesWrap: $("messagesWrap"),
    messages: $("messages"),
    scrollBottomBtn: $("scrollBottomBtn"),

    modeCollegeBtn: $("modeCollegeBtn"),
    modePersonalBtn: $("modePersonalBtn"),
    status: $("status"),

    studioMain: $("studioMain"),
    imageFileInput: $("imageFileInput"),
    cameraFileInput: $("cameraFileInput"),
    docFileInput: $("docFileInput"),
    attachmentPreview: $("attachmentPreview"),

    plusBtn: $("plusBtn"),
    plusPopover: $("plusPopover"),
    plusImageBtn: $("plusImageBtn"),
    plusCameraBtn: $("plusCameraBtn"),
    plusFileBtn: $("plusFileBtn"),
    plusSummarizeBtn: $("plusSummarizeBtn"),
    plusMcqBtn: $("plusMcqBtn"),
    plusVoiceBtn: $("plusVoiceBtn"),
    plusVoiceLabel: $("plusVoiceLabel"),
    plusNewChatBtn: $("plusNewChatBtn"),
    plusNewChatLabel: $("plusNewChatLabel"),

    composer: $("composer"),
    input: $("input"),
    modeCycleBtn: $("modeCycleBtn"),
    micBtn: $("micBtn"),
    sendBtn: $("sendBtn"),
    voiceChatBtn: $("voiceChatBtn"),

    closeDrawerBtn: $("closeDrawerBtn"),
    drawerScrim: $("drawerScrim"),
    brandSub: $("brandSub"),
    newChatBtn: $("newChatBtn"),
    newChatLabel: $("newChatLabel"),
    collegeHistoryGroup: $("collegeHistoryGroup"),
    personalHistoryGroup: $("personalHistoryGroup"),
    collegeHistoryTitle: $("collegeHistoryTitle"),
    personalHistoryTitle: $("personalHistoryTitle"),
    collegeHistoryList: $("collegeHistoryList"),
    personalHistoryList: $("personalHistoryList"),
    drawerVoiceBtn: $("drawerVoiceBtn"),
    talkWithLabel: $("talkWithLabel"),

    voiceOverlay: $("voiceOverlay"),
    voiceBackBtn: $("voiceBackBtn"),
    voiceModeBadge: $("voiceModeBadge"),
    voiceMuteBtn: $("voiceMuteBtn"),
    cloudOrb: $("cloudOrb"),
    voiceStateText: $("voiceStateText"),
    voiceTranscript: $("voiceTranscript"),
    voiceReplyPreview: $("voiceReplyPreview"),
    voiceTypeForm: $("voiceTypeForm"),
    voiceTypeInput: $("voiceTypeInput"),
    voiceEndBtn: $("voiceEndBtn")
  };

  // ------------------------------------------------------------ state
  const state = {
    clientId: localStorage.getItem("clientId") || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
    sessionId: localStorage.getItem("sessionId") || null,
    lang: localStorage.getItem("lang") || "en",
    theme: localStorage.getItem("theme") === "paper" ? "paper" : "slate",
    mode: localStorage.getItem("mode") === "personal" ? "personal" : "college",
    speak: localStorage.getItem("speak") === "1",
    aiConfigured: false,
    modelName: "",
    sessions: [],
    attachments: [],
    busy: false
  };
  localStorage.setItem("clientId", state.clientId);
  if (!UI[state.lang]) state.lang = "en";

  const t = (key) => UI[state.lang][key] || UI.en[key];

  function applyThemeUI() {
    const isPaper = state.theme === "paper";
    document.documentElement.dataset.theme = state.theme;
    if (el.themeColorMeta) el.themeColorMeta.content = isPaper ? "#f7f6f0" : "#181c23";
    if (el.themeBtnLabel) el.themeBtnLabel.textContent = isPaper ? "Paper & Olive" : "Slate & Ice";
    if (el.themeChipLabel) el.themeChipLabel.textContent = isPaper ? "Paper" : "Slate";
  }

  function toggleTheme() {
    state.theme = state.theme === "paper" ? "slate" : "paper";
    localStorage.setItem("theme", state.theme);
    applyThemeUI();
  }

  // ------------------------------------------------------------ 3D Fibonacci Particle Orb
  function initOrb() {
    const canvas = el.orbCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 230;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const pts = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const count = 2600;
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      pts.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;

    function draw(ms) {
      const sec = reducedMotion ? 0 : ms / 1000;
      ctx.clearRect(0, 0, size, size);
      ctx.globalCompositeOperation = "source-over";
      const isPaper = state.theme === "paper";

      const radius = size * 0.36;
      const cx = size / 2;
      const cy = size / 2;
      const rot = sec * 0.35;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      for (let i = 0; i < pts.length; i++) {
        const [x, y, z] = pts[i];
        const rx = x * cosR - z * sinR;
        const rz = x * sinR + z * cosR;
        const disp = 1 + (0.16 * Math.sin(4 * Math.atan2(z, x) + sec * 1.2) * Math.pow(1 - y * y, 1.2) + 0.08 * Math.sin(3 * y + sec * 1.7));
        const px = cx + rx * radius * disp;
        const py = cy + y * radius * disp * 0.92;
        const depth = (rz + 1) / 2;
        const alpha = (isPaper ? 0.22 : 0.18) + (isPaper ? 0.68 : 0.72) * depth;
        const dotSize = 0.65 + 0.95 * depth;
        ctx.fillStyle = isPaper
          ? `rgba(83, 100, 68, ${alpha})`
          : `rgba(175, 198, 228, ${alpha})`;
        ctx.fillRect(px, py, dotSize, dotSize);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    }

    rafId = requestAnimationFrame(draw);
    window.addEventListener("beforeunload", () => cancelAnimationFrame(rafId));
  }

  // ------------------------------------------------------------ API & helpers
  async function api(path, options) {
    const opts = Object.assign({}, options);
    opts.headers = Object.assign({ "X-Client-Id": state.clientId }, opts.headers || {});
    if (opts.body && typeof opts.body !== "string" && !(opts.body instanceof FormData)) {
      opts.body = JSON.stringify(opts.body);
      opts.headers["Content-Type"] = "application/json";
    }
    return fetch(path, opts);
  }

  function setStatus(text, isError) {
    el.status.textContent = text || "";
    el.status.classList.toggle("error", !!isError);
  }

  function nowLabel(iso) {
    const d = iso ? new Date(iso.replace(" ", "T")) : new Date();
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function scrollDown() {
    el.messages.scrollTop = el.messages.scrollHeight;
    updateScrollBtn();
  }

  function updateScrollBtn() {
    if (el.messagesWrap.hidden) {
      el.scrollBottomBtn.hidden = true;
      return;
    }
    const dist = el.messages.scrollHeight - el.messages.scrollTop - el.messages.clientHeight;
    el.scrollBottomBtn.hidden = dist < 80;
  }

  function autoResizeInput() {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 120) + "px";
    syncComposerActionBtn();
  }

  function syncComposerActionBtn() {
    const hasText = el.input.value.trim().length > 0;
    const hasAtt = state.attachments.length > 0;
    const showSend = hasText || hasAtt || state.busy;
    el.sendBtn.hidden = !showSend;
    el.voiceChatBtn.hidden = showSend;
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function renderAttachmentPreview() {
    el.attachmentPreview.innerHTML = "";
    el.attachmentPreview.hidden = state.attachments.length === 0;
    state.attachments.forEach((att, idx) => {
      const chip = document.createElement("div");
      chip.className = "att-chip";

      if (att.isImage && att.previewUrl) {
        const img = document.createElement("img");
        img.className = "att-thumb";
        img.src = att.previewUrl;
        img.alt = att.name;
        chip.appendChild(img);
      } else {
        const icon = document.createElement("span");
        icon.className = "att-file-icon";
        icon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>`;
        chip.appendChild(icon);
      }

      const meta = document.createElement("div");
      meta.className = "att-meta";
      const nameEl = document.createElement("span");
      nameEl.className = "att-name";
      nameEl.textContent = att.name;
      const sizeEl = document.createElement("span");
      sizeEl.className = "att-size";
      sizeEl.textContent = att.sizeLabel;
      meta.append(nameEl, sizeEl);

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "att-remove";
      rm.textContent = "\u00d7";
      rm.setAttribute("aria-label", "Remove " + att.name);
      rm.addEventListener("click", () => {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
        state.attachments.splice(idx, 1);
        renderAttachmentPreview();
        syncComposerActionBtn();
      });

      chip.append(meta, rm);
      el.attachmentPreview.appendChild(chip);
    });
  }

  function addAttachments(fileList) {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setStatus("");
    for (const file of incoming) {
      if (state.attachments.length >= 4) {
        setStatus("You can attach up to 4 files per message.", true);
        break;
      }
      if (file.size > 10 * 1024 * 1024) {
        setStatus(`"${file.name}" exceeds the 10 MB file limit.`, true);
        continue;
      }
      const isImage = (file.type || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
      state.attachments.push({
        file,
        name: file.name || "attachment",
        sizeLabel: formatBytes(file.size),
        isImage,
        previewUrl: isImage ? URL.createObjectURL(file) : null
      });
    }
    renderAttachmentPreview();
    syncComposerActionBtn();
    el.input.focus();
  }

  function closePopovers() {
    el.settingsPopover.classList.remove("is-open");
    el.settingsBtn.setAttribute("aria-expanded", "false");
    el.plusPopover.hidden = true;
    el.plusBtn.setAttribute("aria-expanded", "false");
  }

  function openDrawer() {
    closePopovers();
    el.app.classList.add("drawer-open");
  }

  function closeDrawer() {
    el.app.classList.remove("drawer-open");
  }

  // ------------------------------------------------------------ safe markdown rendering
  function appendInlineFormatted(parent, text) {
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    parts.forEach((part) => {
      if (!part) return;
      if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
        const code = document.createElement("code");
        code.textContent = part.slice(1, -1);
        parent.appendChild(code);
      } else if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
        const strong = document.createElement("strong");
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  function renderBotText(bubble, text) {
    const segments = String(text || "").split(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g);
    for (let i = 0; i < segments.length; i += 3) {
      const plain = segments[i];
      if (plain) {
        const blocks = plain.split(/\n{2,}/);
        blocks.forEach((block) => {
          const lines = block.split("\n").filter((l) => l.trim() !== "");
          if (!lines.length) return;
          const isUl = lines.every((l) => /^[-*]\s+/.test(l.trim()));
          const isOl = !isUl && lines.every((l) => /^\d+\.\s+/.test(l.trim()));
          if (isUl || isOl) {
            const listEl = document.createElement(isOl ? "ol" : "ul");
            lines.forEach((l) => {
              const li = document.createElement("li");
              appendInlineFormatted(li, l.trim().replace(isOl ? /^\d+\.\s+/ : /^[-*]\s+/, ""));
              listEl.appendChild(li);
            });
            bubble.appendChild(listEl);
          } else {
            const p = document.createElement("p");
            lines.forEach((l, idx) => {
              if (idx > 0) p.appendChild(document.createElement("br"));
              appendInlineFormatted(p, l);
            });
            bubble.appendChild(p);
          }
        });
      }
      if (i + 2 < segments.length) {
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = segments[i + 2].replace(/\n$/, "");
        pre.appendChild(code);
        bubble.appendChild(pre);
      }
    }
  }

  // ------------------------------------------------------------ rendering & state sync
  function applyModeUI() {
    el.modeCollegeBtn.setAttribute("aria-pressed", state.mode === "college" ? "true" : "false");
    el.modePersonalBtn.setAttribute("aria-pressed", state.mode === "personal" ? "true" : "false");
    el.input.placeholder = state.mode === "personal" ? t("placeholderPersonal") : t("placeholderCollege");
    el.modeStatusLabel.textContent = state.busy
      ? t("thinking")
      : (state.mode === "personal" ? t("modeStatusPersonal") : t("modeStatusCollege"));
    el.statusDot.classList.toggle("thinking", state.busy);
    el.voiceModeBadge.textContent = state.mode === "personal" ? t("modeStatusPersonal") : t("modeStatusCollege");
    el.collegeHistoryGroup.classList.toggle("is-active", state.mode === "college");
    el.personalHistoryGroup.classList.toggle("is-active", state.mode === "personal");
    updateWelcomeText();
  }

  function updateWelcomeText() {
    el.welcomeKicker.textContent = t("welcomeKicker");
    el.welcomeLine1.textContent = state.mode === "personal" ? t("welcomePersonalL1") : t("welcomeCollegeL1");
    el.welcomeLine2.textContent = state.mode === "personal" ? t("welcomePersonalL2") : t("welcomeCollegeL2");
  }

  function applyLanguageText() {
    document.documentElement.lang = state.lang;
    el.langChipBtn.textContent = state.lang.toUpperCase();
    el.brandSub.textContent = t("sub");
    el.newChatLabel.textContent = t("newChat");
    el.collegeHistoryTitle.textContent = t("historyCollege");
    el.personalHistoryTitle.textContent = t("historyPersonal");
    el.langLabel.textContent = t("language");
    el.modeCollegeBtn.textContent = t("modeCollege");
    el.modePersonalBtn.textContent = t("modePersonal");
    el.clearBtnLabel.textContent = t("clear");
    el.downloadBtnLabel.textContent = t("download");
    el.talkWithLabel.textContent = t("talkWith");
    el.plusVoiceLabel.textContent = t("startVoice");
    el.plusNewChatLabel.textContent = t("newChat");
    el.micBtn.setAttribute("aria-label", t("listening"));
    applyModeUI();
    updateSpeakButton();
  }

  function updateSpeakButton() {
    el.speakBtnLabel.textContent = state.speak ? t("speakOn") : t("speakOff");
    el.speakBtn.setAttribute("aria-pressed", state.speak ? "true" : "false");
  }

  function setChatSurface(hasMessages) {
    el.welcomeStage.hidden = hasMessages;
    el.messagesWrap.hidden = !hasMessages;
    if (!hasMessages) el.scrollBottomBtn.hidden = true;
  }

  function addMessage(role, text, time, isTyping, attachments) {
    setChatSurface(true);
    const wrap = document.createElement("div");
    wrap.className = "msg " + role;

    if (role === "user") {
      const label = document.createElement("div");
      label.className = "msg-micro-label";
      label.textContent = t("yourQuestion");
      wrap.appendChild(label);

      if (attachments && attachments.length) {
        const mediaRow = document.createElement("div");
        mediaRow.className = "msg-attachments";
        attachments.forEach((att) => {
          if (att.isImage && att.previewUrl) {
            const img = document.createElement("img");
            img.className = "msg-att-img";
            img.src = att.previewUrl;
            img.alt = att.name;
            mediaRow.appendChild(img);
          } else {
            const badge = document.createElement("span");
            badge.className = "msg-att-file";
            badge.textContent = "\ud83d\udcc4 " + att.name;
            mediaRow.appendChild(badge);
          }
        });
        wrap.appendChild(mediaRow);
      }

      if (text) {
        const bubble = document.createElement("div");
        bubble.className = "bubble";
        bubble.textContent = text;
        wrap.appendChild(bubble);
      }

      const stamp = document.createElement("div");
      stamp.className = "time";
      stamp.textContent = nowLabel(time);
      wrap.appendChild(stamp);
    } else {
      const head = document.createElement("div");
      head.className = "bot-head";
      head.innerHTML = `<span class="bot-avatar">${STAR_SVG}</span><div><div class="bot-name">CampusAI</div><div class="bot-sub">${t("answerLabel")}</div></div>`;

      const bubble = document.createElement("div");
      bubble.className = "bubble";

      if (isTyping) {
        const shimmer = document.createElement("div");
        shimmer.className = "typing-shimmer";
        shimmer.textContent = t("thinkingBubble");
        bubble.appendChild(shimmer);
        wrap.append(head, bubble);
      } else {
        renderBotText(bubble, text);
        const actions = document.createElement("div");
        actions.className = "msg-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "msg-action-btn";
        copyBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg><span>${t("copy")}</span>`;
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard?.writeText(text);
            const span = copyBtn.querySelector("span");
            if (span) span.textContent = t("copied");
            setTimeout(() => { if (span) span.textContent = t("copy"); }, 1400);
          } catch (e) { /* clipboard optional */ }
        });

        const readBtn = document.createElement("button");
        readBtn.type = "button";
        readBtn.className = "msg-action-btn";
        readBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg><span>${t("readAloud")}</span>`;
        readBtn.addEventListener("click", () => speakImmediate(text));

        const stamp = document.createElement("span");
        stamp.className = "time";
        stamp.textContent = nowLabel(time);

        actions.append(copyBtn, readBtn, stamp);
        wrap.append(head, bubble, actions);
      }
    }

    el.messages.appendChild(wrap);
    scrollDown();
    return wrap;
  }

  function showWelcome() {
    el.messages.innerHTML = "";
    updateWelcomeText();
    setChatSurface(false);
  }

  function renderHistoryGroup(listEl, items, emptyText) {
    listEl.innerHTML = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = emptyText;
      listEl.appendChild(li);
      return;
    }
    items.forEach((s) => {
      const li = document.createElement("li");
      if (s.id === state.sessionId) li.classList.add("active");

      const open = document.createElement("button");
      open.type = "button";
      open.className = "open";

      const titleSpan = document.createElement("span");
      titleSpan.className = "open-title";
      titleSpan.textContent = s.title === "New chat" ? t("newTitle") : s.title;

      open.appendChild(titleSpan);
      open.addEventListener("click", () => {
        openSession(s.id);
        closeDrawer();
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "\u00d7";
      del.setAttribute("aria-label", t("deleteChat"));
      del.title = t("deleteChat");
      del.addEventListener("click", () => deleteChat(s.id));

      li.append(open, del);
      listEl.appendChild(li);
    });
  }

  function renderHistory() {
    const collegeItems = state.sessions.filter((s) => (s.mode || "college") !== "personal");
    const personalItems = state.sessions.filter((s) => s.mode === "personal");
    renderHistoryGroup(el.collegeHistoryList, collegeItems, t("noCollegeHistory"));
    renderHistoryGroup(el.personalHistoryList, personalItems, t("noPersonalHistory"));
  }

  async function refreshSessions() {
    try {
      const res = await api("/api/sessions");
      state.sessions = await res.json();
    } catch (e) {
      state.sessions = [];
      setStatus(t("serverError"), true);
    }
    renderHistory();
    const current = state.sessions.find((s) => s.id === state.sessionId);
    el.chatTitle.textContent = current && current.title !== "New chat" ? current.title : t("newTitle");
  }

  async function refreshConfig() {
    try {
      const res = await api("/api/config");
      const cfg = await res.json();
      state.aiConfigured = !!cfg.ai_configured;
      state.modelName = cfg.model || "";
    } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------ sessions & mode
  async function createSession() {
    const res = await api("/api/sessions", { method: "POST", body: { mode: state.mode } });
    const data = await res.json();
    state.sessionId = data.session_id;
    localStorage.setItem("sessionId", state.sessionId);
    return state.sessionId;
  }

  async function openSession(id) {
    const res = await api("/api/sessions/" + id);
    if (!res.ok) { await startFreshChat(); return; }
    const data = await res.json();
    const msgs = Array.isArray(data) ? data : (data.messages || []);
    if (!Array.isArray(data) && data.mode) {
      state.mode = data.mode === "personal" ? "personal" : "college";
      localStorage.setItem("mode", state.mode);
      applyModeUI();
    }
    state.sessionId = id;
    localStorage.setItem("sessionId", id);
    el.messages.innerHTML = "";
    if (!msgs.length) {
      showWelcome();
    } else {
      msgs.forEach((m) => addMessage(m.role, m.text, m.created_at));
    }
    setStatus("");
    await refreshSessions();
  }

  async function startFreshChat() {
    const empty = state.sessions.find((s) => s.message_count === 0 && (s.mode || "college") === state.mode);
    if (empty) { await openSession(empty.id); return; }
    await createSession();
    showWelcome();
    await refreshSessions();
  }

  async function switchMode(newMode) {
    if (newMode !== "college" && newMode !== "personal") return;
    if (state.mode === newMode) return;
    state.mode = newMode;
    localStorage.setItem("mode", state.mode);
    applyModeUI();
    setStatus("");

    const current = state.sessions.find((s) => s.id === state.sessionId);
    const hasMessages = current ? current.message_count > 0 : !el.welcomeStage.hidden;
    if (hasMessages) {
      // Keep existing College and Personal conversations separate instead of mixing them.
      await startFreshChat();
      return;
    }

    if (state.sessionId) {
      await api("/api/sessions/" + state.sessionId + "/mode", {
        method: "POST",
        body: { mode: state.mode }
      });
    }
    await refreshSessions();
  }

  async function deleteChat(id) {
    if (!window.confirm(t("confirmDelete"))) return;
    await api("/api/sessions/" + id, { method: "DELETE" });
    if (id === state.sessionId) {
      state.sessionId = null;
      localStorage.removeItem("sessionId");
      await refreshSessions();
      await startFreshChat();
    } else {
      await refreshSessions();
    }
  }

  // ------------------------------------------------------------ chatting
  async function sendMessage(text, hintEn, opts = {}) {
    text = (text || "").trim();
    const pendingAtts = opts.skipAttachments ? [] : state.attachments.slice();
    if ((!text && !pendingAtts.length) || state.busy) return null;

    state.busy = true;
    el.sendBtn.disabled = true;
    applyModeUI();
    syncComposerActionBtn();
    setStatus("");

    if (!state.sessionId) await createSession();
    const displayText = text || (pendingAtts.every((a) => a.isImage) ? "Explain this image" : "Analyze attached file(s)");
    addMessage("user", text || displayText, null, false, pendingAtts);

    if (!opts.skipAttachments && pendingAtts.length) {
      state.attachments = [];
      renderAttachmentPreview();
    }
    if (!opts.keepInput) {
      el.input.value = "";
      autoResizeInput();
    }

    const typing = addMessage("bot", "", null, true);

    try {
      let fetchBody;
      if (pendingAtts.length) {
        const fd = new FormData();
        fd.append("session_id", state.sessionId);
        fd.append("message", text);
        fd.append("lang", state.lang);
        fd.append("mode", state.mode);
        fd.append("hint_en", hintEn || "");
        pendingAtts.forEach((a) => fd.append("files", a.file, a.name));
        fetchBody = fd;
      } else {
        fetchBody = {
          session_id: state.sessionId,
          message: text,
          lang: state.lang,
          mode: state.mode,
          hint_en: hintEn || ""
        };
      }

      const res = await api("/api/chat", {
        method: "POST",
        body: fetchBody
      });
      const data = await res.json();
      typing.remove();
      if (!res.ok) {
        const errMsg = data.error || t("serverError");
        setStatus(errMsg, true);
        if (!el.messages.children.length) showWelcome();
        return null;
      } else {
        addMessage("bot", data.reply);
        if (!opts.silentSpeak) speakText(data.reply);
        await refreshSessions();
        return data.reply;
      }
    } catch (e) {
      typing.remove();
      setStatus(t("serverError"), true);
      if (!el.messages.children.length) showWelcome();
      return null;
    } finally {
      state.busy = false;
      el.sendBtn.disabled = false;
      applyModeUI();
      syncComposerActionBtn();
    }
  }

  // ------------------------------------------------------------ clear + download
  async function clearChat() {
    closePopovers();
    if (!state.sessionId) return;
    if (!window.confirm(t("confirmClear"))) return;
    await api("/api/sessions/" + state.sessionId + "/clear", { method: "POST" });
    showWelcome();
    stopSpeaking();
    setStatus(t("cleared"));
    await refreshSessions();
  }

  async function downloadChat() {
    closePopovers();
    if (!state.sessionId) return;
    try {
      const res = await api("/api/sessions/" + state.sessionId + "/download");
      if (!res.ok) { setStatus(t("emptyDownload"), true); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chat_transcript.txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatus(t("downloaded"));
    } catch (e) {
      setStatus(t("serverError"), true);
    }
  }

  // ------------------------------------------------------------ speech helpers
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;

  function speechLocale() {
    return el.langSelect.selectedOptions[0]?.dataset.speech || "en-IN";
  }

  function stripMarkdownForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " code block ")
      .replace(/[`*_#]/g, "");
  }

  function speakImmediate(text, onDone) {
    if (!("speechSynthesis" in window)) {
      if (onDone) onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
    u.lang = speechLocale();
    if (onDone) {
      u.onend = onDone;
      u.onerror = onDone;
    }
    window.speechSynthesis.speak(u);
  }

  function speakText(text) {
    if (!state.speak) return;
    speakImmediate(text);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  // ------------------------------------------------------------ inline dictation mic
  function stopListening() {
    listening = false;
    el.micBtn.setAttribute("aria-pressed", "false");
  }

  function toggleMic() {
    if (!SpeechRecognition) { setStatus(t("noVoice"), true); return; }
    if (listening && recognition) { recognition.stop(); return; }

    recognition = new SpeechRecognition();
    recognition.lang = speechLocale();
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    let finalText = "";

    recognition.onstart = () => {
      listening = true;
      el.micBtn.setAttribute("aria-pressed", "true");
      setStatus(t("listening"));
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      el.input.value = (finalText + interim).trim();
      autoResizeInput();
    };
    recognition.onerror = (event) => {
      const map = {
        "not-allowed": "micDenied", "service-not-allowed": "micDenied", "no-speech": "noSpeech",
        "language-not-supported": "voiceLang", "network": "voiceError"
      };
      setStatus(t(map[event.error] || "voiceError"), true);
    };
    recognition.onend = () => {
      const wasListening = listening;
      stopListening();
      const spoken = el.input.value.trim();
      if (wasListening && spoken) { setStatus(""); sendMessage(spoken); }
    };

    try { recognition.start(); } catch (e) { stopListening(); }
  }

  // ------------------------------------------------------------ Full-Screen Voice Chat Studio
  const voice = {
    open: false,
    muted: false,
    rec: null,
    phase: "idle"
  };

  function setVoicePhase(phase, transcriptText, replyText) {
    voice.phase = phase;
    const live = phase === "listening" || phase === "speaking";
    el.cloudOrb.classList.toggle("live", live);

    const statusMap = {
      listening: t("listening"),
      thinking: t("thinking"),
      speaking: t("speaking"),
      muted: t("voiceMuted"),
      unsupported: t("noVoice"),
      denied: t("micDenied"),
      idle: ""
    };
    el.voiceStateText.textContent = statusMap[phase] ?? "";
    if (transcriptText !== undefined) {
      el.voiceTranscript.textContent = transcriptText ? `“${transcriptText}”` : "";
    }
    if (replyText !== undefined) {
      el.voiceReplyPreview.textContent = replyText ? stripMarkdownForSpeech(replyText) : "";
    }
  }

  function startVoiceLoop() {
    if (!voice.open) return;
    if (voice.muted) { setVoicePhase("muted"); return; }
    if (!SpeechRecognition) { setVoicePhase("unsupported"); return; }

    if (voice.rec) { try { voice.rec.abort(); } catch (e) { /* ignore */ } }
    const rec = new SpeechRecognition();
    rec.lang = speechLocale();
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      setVoicePhase("listening", (finalText + interim).trim());
    };

    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoicePhase("denied");
      }
    };

    rec.onend = () => {
      voice.rec = null;
      if (!voice.open) return;
      if (voice.muted) { setVoicePhase("muted"); return; }
      const spoken = finalText.trim();
      if (spoken) {
        handleVoicePrompt(spoken);
      } else if (voice.phase !== "denied") {
        setTimeout(() => { if (voice.open && !voice.muted) startVoiceLoop(); }, 220);
      }
    };

    voice.rec = rec;
    setVoicePhase("listening", "");
    try { rec.start(); } catch (e) { setVoicePhase("idle"); }
  }

  async function handleVoicePrompt(promptText) {
    if (!voice.open) return;
    setVoicePhase("thinking", promptText, "");
    const reply = await sendMessage(promptText, "", { silentSpeak: true, keepInput: true, skipModal: true });
    if (!voice.open) return;
    if (!reply) {
      const errMsg = state.mode === "personal" && !state.aiConfigured ? t("aiNeedKeyPersonal") : t("serverError");
      setVoicePhase("idle", promptText, errMsg);
      return;
    }
    setVoicePhase("speaking", promptText, reply);
    speakImmediate(reply, () => {
      if (voice.open && !voice.muted) startVoiceLoop();
      else if (voice.open) setVoicePhase("muted");
    });
  }

  function openVoiceStudio() {
    closePopovers();
    closeDrawer();
    if (listening && recognition) recognition.stop();
    voice.open = true;
    voice.muted = false;
    el.voiceMuteBtn.setAttribute("aria-pressed", "false");
    el.voiceOverlay.hidden = false;
    setVoicePhase("listening", "", "");
    startVoiceLoop();
  }

  function closeVoiceStudio() {
    voice.open = false;
    if (voice.rec) { try { voice.rec.abort(); } catch (e) { /* ignore */ } voice.rec = null; }
    stopSpeaking();
    el.voiceOverlay.hidden = true;
    setVoicePhase("idle", "", "");
  }

  // ------------------------------------------------------------ events
  el.input.addEventListener("input", autoResizeInput);
  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (el.input.value.trim() || state.attachments.length) sendMessage(el.input.value);
    }
  });

  el.composer.addEventListener("submit", (e) => {
    e.preventDefault();
    if (el.input.value.trim() || state.attachments.length) sendMessage(el.input.value);
  });

  el.input.addEventListener("paste", (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const pastedFiles = items
      .filter((it) => it.kind === "file")
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (pastedFiles.length) {
      e.preventDefault();
      addAttachments(pastedFiles);
    }
  });

  el.studioMain.addEventListener("dragover", (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
      e.preventDefault();
      el.studioMain.classList.add("drop-active");
    }
  });
  el.studioMain.addEventListener("dragleave", (e) => {
    if (!el.studioMain.contains(e.relatedTarget)) {
      el.studioMain.classList.remove("drop-active");
    }
  });
  el.studioMain.addEventListener("drop", (e) => {
    e.preventDefault();
    el.studioMain.classList.remove("drop-active");
    if (e.dataTransfer?.files?.length) addAttachments(e.dataTransfer.files);
  });

  el.messages.addEventListener("scroll", updateScrollBtn);
  el.scrollBottomBtn.addEventListener("click", scrollDown);

  el.menuBtn.addEventListener("click", openDrawer);
  el.closeDrawerBtn.addEventListener("click", closeDrawer);
  el.drawerScrim.addEventListener("click", closeDrawer);

  el.brandPillBtn.addEventListener("click", () => startFreshChat());
  el.newChatBtn.addEventListener("click", async () => { await startFreshChat(); closeDrawer(); });

  el.modeCollegeBtn.addEventListener("click", () => switchMode("college"));
  el.modePersonalBtn.addEventListener("click", () => switchMode("personal"));
  el.modeCycleBtn.addEventListener("click", () => switchMode(state.mode === "college" ? "personal" : "college"));

  el.langChipBtn.addEventListener("click", () => {
    const opts = Array.from(el.langSelect.options).map((o) => o.value);
    const next = opts[(opts.indexOf(state.lang) + 1) % opts.length];
    el.langSelect.value = next;
    el.langSelect.dispatchEvent(new Event("change"));
  });
  el.langChipBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      el.langChipBtn.click();
    }
  });

  el.settingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = !el.settingsPopover.classList.contains("is-open");
    closePopovers();
    if (opening) {
      el.settingsPopover.classList.add("is-open");
      el.settingsBtn.setAttribute("aria-expanded", "true");
    }
  });

  el.plusBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = el.plusPopover.hidden;
    closePopovers();
    if (opening) {
      el.plusPopover.hidden = false;
      el.plusBtn.setAttribute("aria-expanded", "true");
    }
  });

  el.settingsPopover.addEventListener("click", (e) => e.stopPropagation());
  el.plusPopover.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", closePopovers);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePopovers();
      closeDrawer();
    }
  });

  el.plusImageBtn.addEventListener("click", () => { closePopovers(); el.imageFileInput.click(); });
  el.plusCameraBtn.addEventListener("click", () => { closePopovers(); el.cameraFileInput.click(); });
  el.plusFileBtn.addEventListener("click", () => { closePopovers(); el.docFileInput.click(); });

  el.imageFileInput.addEventListener("change", () => { addAttachments(el.imageFileInput.files); el.imageFileInput.value = ""; });
  el.cameraFileInput.addEventListener("change", () => { addAttachments(el.cameraFileInput.files); el.cameraFileInput.value = ""; });
  el.docFileInput.addEventListener("change", () => { addAttachments(el.docFileInput.files); el.docFileInput.value = ""; });

  el.plusSummarizeBtn.addEventListener("click", () => {
    closePopovers();
    if (state.attachments.length) {
      sendMessage("Summarize and explain the attached content clearly.");
    } else {
      el.input.value = "Summarize and explain clearly: ";
      autoResizeInput();
      el.input.focus();
    }
  });

  el.plusMcqBtn.addEventListener("click", () => {
    closePopovers();
    if (state.attachments.length) {
      sendMessage("Generate 5 practice MCQs with answers and brief explanations from the attached material.");
    } else {
      el.input.value = "Generate 5 practice MCQs with answers on: ";
      autoResizeInput();
      el.input.focus();
    }
  });

  el.plusVoiceBtn.addEventListener("click", openVoiceStudio);
  el.plusNewChatBtn.addEventListener("click", async () => { closePopovers(); await startFreshChat(); });

  el.clearBtn.addEventListener("click", clearChat);
  el.downloadBtn.addEventListener("click", downloadChat);
  el.micBtn.addEventListener("click", toggleMic);
  el.voiceChatBtn.addEventListener("click", openVoiceStudio);
  el.drawerVoiceBtn.addEventListener("click", openVoiceStudio);

  el.voiceBackBtn.addEventListener("click", closeVoiceStudio);
  el.voiceEndBtn.addEventListener("click", closeVoiceStudio);
  el.voiceMuteBtn.addEventListener("click", () => {
    voice.muted = !voice.muted;
    el.voiceMuteBtn.setAttribute("aria-pressed", voice.muted ? "true" : "false");
    if (voice.muted) {
      if (voice.rec) { try { voice.rec.abort(); } catch (e) { /* ignore */ } }
      stopSpeaking();
      setVoicePhase("muted");
    } else {
      startVoiceLoop();
    }
  });
  el.voiceTypeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = el.voiceTypeInput.value.trim();
    if (!msg) return;
    el.voiceTypeInput.value = "";
    if (voice.rec) { try { voice.rec.abort(); } catch (err) { /* ignore */ } }
    stopSpeaking();
    handleVoicePrompt(msg);
  });

  el.themeBtn.addEventListener("click", toggleTheme);
  el.themeChipBtn.addEventListener("click", toggleTheme);

  el.speakBtn.addEventListener("click", () => {
    state.speak = !state.speak;
    localStorage.setItem("speak", state.speak ? "1" : "0");
    if (!state.speak) stopSpeaking();
    updateSpeakButton();
  });

  el.langSelect.addEventListener("change", async () => {
    state.lang = el.langSelect.value;
    localStorage.setItem("lang", state.lang);
    if (listening && recognition) recognition.stop();
    applyLanguageText();
    renderHistory();
    await refreshSessions();
  });

  // ------------------------------------------------------------ start
  (async function init() {
    applyThemeUI();
    initOrb();
    el.langSelect.value = state.lang;
    applyLanguageText();
    syncComposerActionBtn();
    await refreshConfig();
    showWelcome();
    await refreshSessions();

    const known = state.sessions.find((s) => s.id === state.sessionId);
    if (known) await openSession(known.id);
    else if (state.sessions.length) await openSession(state.sessions[0].id);
    else await startFreshChat();
  })();
})();
