/* OrbitAI — Voice Chat Studio UI + College/Personal Hybrid Backend Integration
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
      placeholderCollege: "Ask OrbitAI", placeholderPersonal: "Ask Personal AI",
      clear: "Clear chat", download: "Download",
      speakOn: "Read aloud: on", speakOff: "Read aloud: off",
      welcomeKicker: "Hi, I'm OrbitAI!",
      welcomeCollegeL1: "What are we", welcomeCollegeL2: "studying today?",
      welcomePersonalL1: "How can I", welcomePersonalL2: "help you today?",
      listening: "Listening…", thinking: "Thinking…", speaking: "Speaking…",
      voiceMuted: "Microphone muted",
      thinkingBubble: "Thinking through your question…",
      yourQuestion: "Your question", answerLabel: "Answer",
      copy: "Copy", copied: "Copied", readAloud: "Read aloud",
      talkWith: "Talk with OrbitAI", startVoice: "Start voice studio", pluginsLabel: "Plugins", managePlugins: "Add / manage plugins",
      hintCollege: "College FAQ", hintPersonal: "Personal AI",
      confirmClear: "Clear all messages in this chat?", cleared: "Chat cleared.",
      emptyDownload: "This chat is empty, so there is nothing to download.", downloaded: "Transcript downloaded.",
      noVoice: "Voice input is not supported in this browser. Try Chrome, Edge or Safari.",
      micDenied: "Microphone access was blocked. Allow the microphone in browser settings.",
      noSpeech: "I did not hear anything. Tap the mic and try again.",
      voiceLang: "Browser cannot recognise speech in this language. Try typing instead.",
      voiceError: "Voice input failed. Check your connection and try again.",
      serverError: "Could not reach the server. Make sure the app is running.", newTitle: "OrbitAI",
      deleteChat: "Delete this chat", confirmDelete: "Delete this chat permanently?"
    },
    kn: {
      sub: "ವಿದ್ಯಾರ್ಥಿ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯಕ", newChat: "ಹೊಸ ಚಾಟ್",
      historyCollege: "ಕಾಲೇಜು ಇತ್ತೀಚಿನದು", historyPersonal: "ವೈಯಕ್ತಿಕ ಇತ್ತೀಚಿನದು",
      noCollegeHistory: "ಇನ್ನೂ ಕಾಲೇಜು ಚಾಟ್‌ಗಳಿಲ್ಲ", noPersonalHistory: "ಇನ್ನೂ ವೈಯಕ್ತಿಕ ಚಾಟ್‌ಗಳಿಲ್ಲ",
      language: "ಭಾಷೆ", modeCollege: "ಕಾಲೇಜು", modePersonal: "ವೈಯಕ್ತಿಕ",
      modeStatusCollege: "ಕಾಲೇಜು ಸಹಾಯಕ", modeStatusPersonal: "ವೈಯಕ್ತಿಕ ಸಹಾಯಕ",
      placeholderCollege: "OrbitAI ಅನ್ನು ಕೇಳಿ", placeholderPersonal: "ವೈಯಕ್ತಿಕ AI ಅನ್ನು ಕೇಳಿ",
      clear: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಿ", download: "ಡೌನ್‌ಲೋಡ್",
      speakOn: "ಓದಿ ಹೇಳು: ಆನ್", speakOff: "ಓದಿ ಹೇಳು: ಆಫ್",
      welcomeKicker: "ನಮಸ್ಕಾರ, ನಾನು OrbitAI!",
      welcomeCollegeL1: "ಇಂದು ನಾವು ಏನು", welcomeCollegeL2: "ಕಲಿಯೋಣ?",
      welcomePersonalL1: "ನಾನು ನಿಮಗೆ ಹೇಗೆ", welcomePersonalL2: "ಸಹಾಯ ಮಾಡಲಿ?",
      listening: "ಆಲಿಸುತ್ತಿದ್ದೇನೆ…", thinking: "ಆಲೋಚಿಸುತ್ತಿದ್ದೇನೆ…", speaking: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ…",
      voiceMuted: "ಮೈಕ್ರೊಫೋನ್ ಮ್ಯೂಟ್ ಆಗಿದೆ",
      thinkingBubble: "ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರ ಹುಡುಕುತ್ತಿದ್ದೇನೆ…",
      yourQuestion: "ನಿಮ್ಮ ಪ್ರಶ್ನೆ", answerLabel: "ಉತ್ತರ",
      copy: "ಕಾಪಿ", copied: "ಕಾಪಿ ಆಯಿತು", readAloud: "ಓದಿ ಹೇಳು",
      talkWith: "OrbitAI ಜೊತೆ ಮಾತನಾಡಿ", startVoice: "ವಾಯ್ಸ್ ಸ್ಟುಡಿಯೋ ಪ್ರಾರಂಭಿಸಿ", pluginsLabel: "ಪ್ಲಗಿನ್‌ಗಳು", managePlugins: "ಪ್ಲಗಿನ್ ಸೇರಿಸಿ / ನಿರ್ವಹಿಸಿ",
      hintCollege: "ಕಾಲೇಜು FAQ", hintPersonal: "ವೈಯಕ್ತಿಕ AI",
      confirmClear: "ಈ ಚಾಟ್‌ನ ಎಲ್ಲಾ ಸಂದೇಶಗಳನ್ನು ಅಳಿಸಬೇಕೆ?", cleared: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಲಾಗಿದೆ.",
      emptyDownload: "ಈ ಚಾಟ್ ಖಾಲಿಯಾಗಿದೆ, ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಏನೂ ಇಲ್ಲ.", downloaded: "ಚಾಟ್ ಪ್ರತಿ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ.",
      noVoice: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.",
      micDenied: "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ.",
      noSpeech: "ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      voiceLang: "ಈ ಭಾಷೆಯ ಧ್ವನಿ ಗುರುತಿಸಲಾಗುತ್ತಿಲ್ಲ.",
      voiceError: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ವಿಫಲವಾಯಿತು.",
      serverError: "ಸರ್ವರ್ ತಲುಪಲಾಗಲಿಲ್ಲ.", newTitle: "OrbitAI",
      deleteChat: "ಈ ಚಾಟ್ ಅಳಿಸಿ", confirmDelete: "ಈ ಚಾಟ್ ಅನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೆ?"
    },
    hi: {
      sub: "छात्र एवं व्यक्तिगत सहायक", newChat: "नई चैट",
      historyCollege: "कॉलेज चैट इतिहास", historyPersonal: "व्यक्तिगत चैट इतिहास",
      noCollegeHistory: "अभी कोई कॉलेज चैट नहीं", noPersonalHistory: "अभी कोई व्यक्तिगत चैट नहीं",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "व्यक्तिगत",
      modeStatusCollege: "कॉलेज सहायक", modeStatusPersonal: "व्यक्तिगत सहायक",
      placeholderCollege: "OrbitAI से पूछें", placeholderPersonal: "पर्सनल AI से पूछें",
      clear: "चैट साफ़ करें", download: "डाउनलोड",
      speakOn: "पढ़कर सुनाएँ: चालू", speakOff: "पढ़कर सुनाएँ: बंद",
      welcomeKicker: "नमस्ते, मैं OrbitAI हूँ!",
      welcomeCollegeL1: "आज हम क्या", welcomeCollegeL2: "पढ़ने वाले हैं?",
      welcomePersonalL1: "आज मैं आपकी", welcomePersonalL2: "क्या मदद करूँ?",
      listening: "सुन रहा हूँ…", thinking: "सोच रहा हूँ…", speaking: "बोल रहा हूँ…",
      voiceMuted: "माइक्रोफ़ोन म्यूट है",
      thinkingBubble: "आपके सवाल पर विचार कर रहा हूँ…",
      yourQuestion: "आपका प्रश्न", answerLabel: "उत्तर",
      copy: "कॉपी", copied: "कॉपी हुआ", readAloud: "सुनें",
      talkWith: "OrbitAI से बात करें", startVoice: "वॉइस स्टूडियो शुरू करें", pluginsLabel: "प्लगइन्स", managePlugins: "प्लगइन जोड़ें / प्रबंधित करें",
      hintCollege: "कॉलेज FAQ", hintPersonal: "पर्सनल AI",
      confirmClear: "इस चैट के सभी संदेश हटाएँ?", cleared: "चैट साफ़ हो गई।",
      emptyDownload: "यह चैट खाली है, डाउनलोड करने के लिए कुछ नहीं है।", downloaded: "चैट ट्रांसक्रिप्ट डाउनलोड हो गया।",
      noVoice: "इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है।",
      micDenied: "माइक्रोफ़ोन की अनुमति रोकी गई है।",
      noSpeech: "कुछ सुनाई नहीं दिया। फिर कोशिश करें।",
      voiceLang: "यह ब्राउज़र इस भाषा की आवाज़ नहीं पहचान सकता।",
      voiceError: "वॉइस इनपुट विफल रहा।",
      serverError: "सर्वर तक नहीं पहुँच सके।", newTitle: "OrbitAI",
      deleteChat: "यह चैट हटाएँ", confirmDelete: "क्या यह चैट हमेशा के लिए हटानी है?"
    },
    mr: {
      sub: "विद्यार्थी व वैयक्तिक सहाय्यक", newChat: "नवीन चॅट",
      historyCollege: "कॉलेज अलीकडील", historyPersonal: "वैयक्तिक अलीकडील",
      noCollegeHistory: "अजून कॉलेज चॅट नाहीत", noPersonalHistory: "अजून वैयक्तिक चॅट नाहीत",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "वैयक्तिक",
      modeStatusCollege: "कॉलेज सहाय्यक", modeStatusPersonal: "वैयक्तिक सहाय्यक",
      placeholderCollege: "OrbitAI ला विचारा", placeholderPersonal: "पर्सनल AI ला विचारा",
      clear: "चॅट साफ करा", download: "डाउनलोड",
      speakOn: "वाचून दाखवा: चालू", speakOff: "वाचून दाखवा: बंद",
      welcomeKicker: "नमस्कार, मी OrbitAI आहे!",
      welcomeCollegeL1: "आज आपण काय", welcomeCollegeL2: "अभ्यासणार आहोत?",
      welcomePersonalL1: "आज मी तुम्हाला", welcomePersonalL2: "कशी मदत करू?",
      listening: "ऐकत आहे…", thinking: "विचार करत आहे…", speaking: "बोलत आहे…",
      voiceMuted: "मायक्रोफोन म्यूट आहे",
      thinkingBubble: "तुमच्या प्रश्नाचे उत्तर शोधत आहे…",
      yourQuestion: "तुमचा प्रश्न", answerLabel: "उत्तर",
      copy: "कॉपी", copied: "कॉपी केले", readAloud: "ऐका",
      talkWith: "OrbitAI शी बोला", startVoice: "व्हॉइस स्टुडिओ सुरू करा", pluginsLabel: "प्लगिन्स", managePlugins: "प्लगइन जोडा / व्यवस्थापित करा",
      hintCollege: "कॉलेज FAQ", hintPersonal: "पर्सनल AI",
      confirmClear: "या चॅटमधील सर्व संदेश काढायचे?", cleared: "चॅट साफ केली.",
      emptyDownload: "ही चॅट रिकामी आहे, डाउनलोड करण्यासाठी काही नाही.", downloaded: "चॅट ट्रान्सक्रिप्ट डाउनलोड झाले.",
      noVoice: "या ब्राउझरमध्ये व्हॉइस इनपुट समर्थित नाही.",
      micDenied: "मायक्रोफोनची परवानगी नाकारली आहे.",
      noSpeech: "काही ऐकू आले नाही. पुन्हा प्रयत्न करा.",
      voiceLang: "या भाषेतील आवाज ओळखता येत नाही.",
      voiceError: "व्हॉइस इनपुट अयशस्वी.",
      serverError: "सर्व्हरशी संपर्क होऊ शकला नाही.", newTitle: "OrbitAI",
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
    pluginsBtn: $("pluginsBtn"),
    pluginsBtnLabel: $("pluginsBtnLabel"),
    waSettingsBtn: $("waSettingsBtn"),
    pluginsChipBtn: $("pluginsChipBtn"),
    pluginsChipLabel: $("pluginsChipLabel"),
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
    plusPluginsBtn: $("plusPluginsBtn"),
    plusPluginsLabel: $("plusPluginsLabel"),
    plusWaBtn: $("plusWaBtn"),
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
    voiceEndBtn: $("voiceEndBtn"),

    pluginsModal: $("pluginsModal"),
    pluginsCloseBtn: $("pluginsCloseBtn"),
    tabInstalledBtn: $("tabInstalledBtn"),
    tabAddBtn: $("tabAddBtn"),
    tabStoreBtn: $("tabStoreBtn"),
    installedCount: $("installedCount"),
    pluginPanelInstalled: $("pluginPanelInstalled"),
    installedPluginsList: $("installedPluginsList"),
    installedPluginsEmpty: $("installedPluginsEmpty"),
    emptyGoStoreBtn: $("emptyGoStoreBtn"),
    emptyGoAddBtn: $("emptyGoAddBtn"),
    pluginFormPanel: $("pluginFormPanel"),
    pluginEditId: $("pluginEditId"),
    pluginJsonImportInput: $("pluginJsonImportInput"),
    pluginImportBtn: $("pluginImportBtn"),
    pluginNameInput: $("pluginNameInput"),
    pluginSlugInput: $("pluginSlugInput"),
    pluginKindSelect: $("pluginKindSelect"),
    pluginScopeSelect: $("pluginScopeSelect"),
    pluginDescInput: $("pluginDescInput"),
    pluginPromptFields: $("pluginPromptFields"),
    pluginInstructionsInput: $("pluginInstructionsInput"),
    pluginAlwaysActiveInput: $("pluginAlwaysActiveInput"),
    pluginKnowledgeFields: $("pluginKnowledgeFields"),
    pluginKnowledgeInput: $("pluginKnowledgeInput"),
    pluginWebhookFields: $("pluginWebhookFields"),
    pluginUrlInput: $("pluginUrlInput"),
    pluginMethodSelect: $("pluginMethodSelect"),
    pluginHeadersInput: $("pluginHeadersInput"),
    pluginFormFeedback: $("pluginFormFeedback"),
    pluginCancelEditBtn: $("pluginCancelEditBtn"),
    pluginSaveBtn: $("pluginSaveBtn"),
    pluginPanelStore: $("pluginPanelStore"),
    starterPluginsList: $("starterPluginsList"),

    waModal: $("waModal"),
    waCloseBtn: $("waCloseBtn"),
    waConnBadge: $("waConnBadge"),
    waMetaText: $("waMetaText"),
    waQrBox: $("waQrBox"),
    waQrImg: $("waQrImg"),
    waRefreshGroupsBtn: $("waRefreshGroupsBtn"),
    waResyncBtn: $("waResyncBtn"),
    waDisconnectBtn: $("waDisconnectBtn"),
    waReconnectBtn: $("waReconnectBtn"),
    waFeedback: $("waFeedback"),
    waTabGroupsBtn: $("waTabGroupsBtn"),
    waTabFeedBtn: $("waTabFeedBtn"),
    waGroupsPanel: $("waGroupsPanel"),
    waGroupsList: $("waGroupsList"),
    waGroupsEmpty: $("waGroupsEmpty"),
    waSaveAuthBtn: $("waSaveAuthBtn"),
    waFeedPanel: $("waFeedPanel"),
    waFilterRow: $("waFilterRow"),
    waFeedMediaList: $("waFeedMediaList"),
    waFeedMsgsList: $("waFeedMsgsList")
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
    searchConfigured: false,
    whatsappConfigured: false,
    modelName: "",
    academicLabel: "",
    sessions: [],
    plugins: [],
    pluginCatalog: [],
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
    el.plusPluginsLabel.textContent = t("managePlugins");
    el.plusNewChatLabel.textContent = t("newChat");
    el.micBtn.setAttribute("aria-label", t("listening"));
    applyModeUI();
    updateSpeakButton();
    updatePluginsBadge();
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

  function createResourceCards(resources) {
    const box = document.createElement("div");
    box.className = "resource-cards";
    const hasPdfs = resources.some((r) => r && (r.kind === "pdf" || r.kind === "wa_pdf"));
    const heading = document.createElement("div");
    heading.className = "resource-cards-label";
    heading.textContent = hasPdfs ? "Verified Study PDFs & Group Documents" : "Alternative Study Resources";
    box.appendChild(heading);

    resources.forEach((res) => {
      if (!res || !res.url) return;
      const card = document.createElement("div");
      card.className = "resource-card";

      const head = document.createElement("div");
      head.className = "resource-card-head";
      const titleWrap = document.createElement("div");

      const title = document.createElement("div");
      title.className = "resource-card-title";
      title.textContent = res.title || "Study Resource";

      const meta = document.createElement("div");
      meta.className = "resource-card-meta";

      const isWaMedia = res.kind === "wa_pdf" || res.kind === "wa_doc" || res.kind === "wa_image";
      const viewHref = isWaMedia
        ? `/api/whatsapp/media/${encodeURIComponent(res.id)}?view=1&client_id=${encodeURIComponent(state.clientId)}`
        : res.url;

      const sourceLink = document.createElement("a");
      sourceLink.className = "resource-source-pill";
      sourceLink.href = viewHref;
      sourceLink.target = "_blank";
      sourceLink.rel = "noopener noreferrer";
      sourceLink.textContent = res.source || "Source";
      sourceLink.title = res.source || res.url;
      meta.appendChild(sourceLink);

      if (res.sent_at) {
        const dateSpan = document.createElement("span");
        dateSpan.textContent = res.sent_at;
        meta.appendChild(dateSpan);
      }

      if (res.kind === "pdf" || isWaMedia) {
        const sizeBadge = document.createElement("span");
        sizeBadge.textContent = res.size_label || "PDF";
        meta.appendChild(sizeBadge);
      }

      titleWrap.append(title, meta);
      head.appendChild(titleWrap);
      card.appendChild(head);

      if (res.description && res.kind !== "pdf" && !isWaMedia) {
        const desc = document.createElement("p");
        desc.className = "resource-card-desc";
        desc.textContent = res.description;
        card.appendChild(desc);
      }

      const actions = document.createElement("div");
      actions.className = "resource-card-actions";

      if (res.kind === "pdf" && res.id) {
        const viewUrl = `/api/resources/view/${encodeURIComponent(res.id)}?client_id=${encodeURIComponent(state.clientId)}`;
        const dlUrl = `/api/resources/download/${encodeURIComponent(res.id)}?client_id=${encodeURIComponent(state.clientId)}`;

        const viewBtn = document.createElement("a");
        viewBtn.className = "resource-btn";
        viewBtn.href = viewUrl;
        viewBtn.target = "_blank";
        viewBtn.rel = "noopener noreferrer";
        viewBtn.textContent = "View PDF";

        const dlBtn = document.createElement("a");
        dlBtn.className = "resource-btn";
        dlBtn.href = dlUrl;
        dlBtn.setAttribute("download", "");
        dlBtn.textContent = "Download PDF";

        const sumBtn = document.createElement("button");
        sumBtn.type = "button";
        sumBtn.className = "resource-btn resource-btn-primary";
        sumBtn.textContent = "Summarize PDF";
        sumBtn.addEventListener("click", () => summarizePdfResource(res, sumBtn));

        const waBtn = document.createElement("button");
        waBtn.type = "button";
        waBtn.className = "resource-btn";
        waBtn.textContent = "WhatsApp";
        waBtn.title = "Send PDF via WhatsApp";
        waBtn.addEventListener("click", () => sendResourceWhatsApp(res, waBtn));

        actions.append(viewBtn, dlBtn, sumBtn, waBtn);
      } else if (isWaMedia && res.id) {
        const viewUrl = `/api/whatsapp/media/${encodeURIComponent(res.id)}?view=1&client_id=${encodeURIComponent(state.clientId)}`;
        const dlUrl = `/api/whatsapp/media/${encodeURIComponent(res.id)}?download=1&client_id=${encodeURIComponent(state.clientId)}`;

        const viewBtn = document.createElement("a");
        viewBtn.className = "resource-btn";
        viewBtn.href = viewUrl;
        viewBtn.target = "_blank";
        viewBtn.rel = "noopener noreferrer";
        viewBtn.textContent = res.kind === "wa_pdf" ? "View PDF" : "View File";

        const dlBtn = document.createElement("a");
        dlBtn.className = "resource-btn";
        dlBtn.href = dlUrl;
        dlBtn.setAttribute("download", "");
        dlBtn.textContent = res.kind === "wa_pdf" ? "Download PDF" : "Download";

        actions.append(viewBtn, dlBtn);

        if (res.kind === "wa_pdf") {
          const sumBtn = document.createElement("button");
          sumBtn.type = "button";
          sumBtn.className = "resource-btn resource-btn-primary";
          sumBtn.textContent = "Summarize PDF";
          sumBtn.addEventListener("click", () => summarizePdfResource(res, sumBtn));
          actions.appendChild(sumBtn);
        }
      } else {
        const openBtn = document.createElement("a");
        openBtn.className = "resource-btn";
        openBtn.href = res.url;
        openBtn.target = "_blank";
        openBtn.rel = "noopener noreferrer";
        openBtn.textContent = "Open Resource \u2197";
        actions.appendChild(openBtn);
      }

      card.appendChild(actions);
      box.appendChild(card);
    });
    return box;
  }

  async function summarizePdfResource(res, btn) {
    if (!res || !res.id || state.busy) return;
    if (!state.sessionId) await createSession();
    state.busy = true;
    btn.disabled = true;
    const origText = btn.textContent;
    btn.textContent = "Summarizing\u2026";
    setStatus("");
    applyModeUI();

    addMessage("user", `Summarize PDF: ${res.title}`);
    const typing = addMessage("bot", "", null, true);

    try {
      const resp = await api("/api/resources/summarize", {
        method: "POST",
        body: { session_id: state.sessionId, resource_id: res.id, lang: state.lang }
      });
      const data = await resp.json();
      typing.remove();
      if (!resp.ok) {
        setStatus(data.error || t("serverError"), true);
        return;
      }
      addMessage("bot", data.reply);
      speakText(data.reply);
      await refreshSessions();
    } catch (e) {
      typing.remove();
      setStatus(t("serverError"), true);
    } finally {
      state.busy = false;
      btn.disabled = false;
      btn.textContent = origText;
      applyModeUI();
      syncComposerActionBtn();
    }
  }

  async function sendResourceWhatsApp(res, btn) {
    if (!res || !res.id) return;
    btn.disabled = true;
    try {
      const stResp = await api("/api/whatsapp/status");
      const st = await stResp.json();
      state.whatsappConfigured = !!st.ready;
      if (!st.ready) {
        if (st.bridge && st.bridge.hasQr) {
          setStatus("Scan WhatsApp QR at http://127.0.0.1:3001/qr first, then click WhatsApp.", true);
        } else {
          setStatus("Start whatsapp-service and scan QR in WhatsApp settings, or configure WhatsApp Cloud API.", true);
        }
        return;
      }
      const phone = window.prompt("Enter WhatsApp number with country code (e.g. 919876543210):");
      if (!phone || !phone.trim()) return;
      if (!state.sessionId) await createSession();
      const resp = await api("/api/resources/send-whatsapp", {
        method: "POST",
        body: { session_id: state.sessionId, resource_id: res.id, phone: phone.trim() }
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus(data.error || "WhatsApp send failed.", true);
      } else {
        setStatus(data.message || "Sent via WhatsApp!");
      }
    } catch (e) {
      setStatus(t("serverError"), true);
    } finally {
      btn.disabled = false;
    }
  }

  function addMessage(role, text, time, isTyping, attachments, pluginsUsed, resources, academicLabel) {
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
      head.innerHTML = `<span class="bot-avatar">${STAR_SVG}</span><div><div class="bot-name">OrbitAI</div><div class="bot-sub">${t("answerLabel")}</div></div>`;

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
        wrap.append(head);
        if (academicLabel) {
          const acadChip = document.createElement("div");
          acadChip.className = "msg-academic-chip";
          acadChip.textContent = academicLabel;
          wrap.appendChild(acadChip);
        }
        wrap.append(bubble);
        if (Array.isArray(resources) && resources.length) {
          wrap.appendChild(createResourceCards(resources));
        }
        if (Array.isArray(pluginsUsed) && pluginsUsed.length) {
          const badgeRow = document.createElement("div");
          badgeRow.className = "msg-plugin-badges";
          pluginsUsed.forEach((pName) => {
            const b = document.createElement("span");
            b.className = "msg-plugin-badge";
            b.textContent = "Plugin: " + pName;
            badgeRow.appendChild(b);
          });
          wrap.appendChild(badgeRow);
        }
        wrap.appendChild(actions);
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
      state.searchConfigured = !!cfg.search_configured;
      state.whatsappConfigured = !!cfg.whatsapp_configured;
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
    state.academicLabel = (!Array.isArray(data) && data.academic_label) ? data.academic_label : "";
    if (!msgs.length) {
      showWelcome();
    } else {
      msgs.forEach((m) => addMessage(m.role, m.text, m.created_at, false, null, null, m.resources));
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
        if (data.academic_label) state.academicLabel = data.academic_label;
        addMessage("bot", data.reply, null, false, null, data.plugins_used, data.resources, data.academic_label);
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
      closePluginsModal();
      closeWaModal();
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
  el.plusPluginsBtn.addEventListener("click", () => { closePopovers(); openPluginsModal("installed"); });
  el.plusWaBtn.addEventListener("click", () => { closePopovers(); openWaModal(); });
  el.plusNewChatBtn.addEventListener("click", async () => { closePopovers(); await startFreshChat(); });

  el.pluginsBtn.addEventListener("click", () => { closePopovers(); openPluginsModal("installed"); });
  el.waSettingsBtn.addEventListener("click", () => { closePopovers(); openWaModal(); });
  el.waCloseBtn.addEventListener("click", closeWaModal);
  el.waModal.addEventListener("click", (e) => { if (e.target === el.waModal) closeWaModal(); });
  el.waTabGroupsBtn.addEventListener("click", () => setWaTab("groups"));
  el.waTabFeedBtn.addEventListener("click", () => { setWaTab("feed"); loadWaFeed(waState.filterCat); });
  el.waRefreshGroupsBtn.addEventListener("click", refreshWaGroups);
  el.waSaveAuthBtn.addEventListener("click", saveAndSyncWaGroups);
  el.waResyncBtn.addEventListener("click", resyncWaGroups);
  el.waDisconnectBtn.addEventListener("click", disconnectWa);
  el.waReconnectBtn.addEventListener("click", reconnectWa);
  el.waFilterRow.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      waState.filterCat = btn.dataset.cat || "";
      el.waFilterRow.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("is-active", b === btn));
      loadWaFeed(waState.filterCat);
    });
  });
  el.pluginsChipBtn.addEventListener("click", () => { closePopovers(); openPluginsModal("installed"); });
  el.pluginsCloseBtn.addEventListener("click", closePluginsModal);
  el.pluginsModal.addEventListener("click", (e) => { if (e.target === el.pluginsModal) closePluginsModal(); });
  el.tabInstalledBtn.addEventListener("click", () => setPluginTab("installed"));
  el.tabAddBtn.addEventListener("click", () => setPluginTab("add"));
  el.tabStoreBtn.addEventListener("click", () => setPluginTab("store"));
  el.emptyGoStoreBtn.addEventListener("click", () => setPluginTab("store"));
  el.emptyGoAddBtn.addEventListener("click", () => { resetPluginForm(); setPluginTab("add"); });
  el.pluginKindSelect.addEventListener("change", syncPluginKindFields);
  el.pluginCancelEditBtn.addEventListener("click", () => { resetPluginForm(); setPluginTab("installed"); });
  el.pluginFormPanel.addEventListener("submit", submitPluginForm);
  el.pluginImportBtn.addEventListener("click", () => el.pluginJsonImportInput.click());
  el.pluginJsonImportInput.addEventListener("change", () => {
    const file = el.pluginJsonImportInput.files?.[0];
    el.pluginJsonImportInput.value = "";
    if (file) importPluginJsonFile(file);
  });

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

  // ------------------------------------------------------------ plugins
  const KIND_LABELS = { prompt: "Skill", knowledge: "Knowledge", webhook: "Webhook" };
  const SCOPE_LABELS = { both: "College & Personal", college: "College", personal: "Personal" };

  function updatePluginsBadge() {
    const activeCount = state.plugins.filter((p) => p.enabled).length;
    const totalCount = state.plugins.length;
    const base = t("pluginsLabel");
    if (el.pluginsBtnLabel) {
      el.pluginsBtnLabel.textContent = activeCount ? `${base} · ${activeCount}` : base;
    }
    if (el.pluginsChipLabel) {
      el.pluginsChipLabel.textContent = activeCount ? `${base} (${activeCount})` : base;
    }
    if (el.pluginsChipBtn) {
      el.pluginsChipBtn.classList.toggle("has-active", activeCount > 0);
    }
    if (el.installedCount) {
      el.installedCount.textContent = String(totalCount);
    }
  }

  function setPluginFeedback(msg, kind) {
    el.pluginFormFeedback.textContent = msg || "";
    el.pluginFormFeedback.className = "modal-feedback" + (kind ? " " + kind : "");
  }

  function syncPluginKindFields() {
    const kind = el.pluginKindSelect.value;
    el.pluginPromptFields.hidden = kind !== "prompt";
    el.pluginKnowledgeFields.hidden = kind !== "knowledge";
    el.pluginWebhookFields.hidden = kind !== "webhook";
  }

  function setPluginTab(tab) {
    const isInstalled = tab === "installed";
    const isAdd = tab === "add";
    const isStore = tab === "store";
    el.tabInstalledBtn.classList.toggle("is-active", isInstalled);
    el.tabAddBtn.classList.toggle("is-active", isAdd);
    el.tabStoreBtn.classList.toggle("is-active", isStore);
    el.tabInstalledBtn.setAttribute("aria-selected", isInstalled ? "true" : "false");
    el.tabAddBtn.setAttribute("aria-selected", isAdd ? "true" : "false");
    el.tabStoreBtn.setAttribute("aria-selected", isStore ? "true" : "false");
    el.pluginPanelInstalled.hidden = !isInstalled;
    el.pluginFormPanel.hidden = !isAdd;
    el.pluginPanelStore.hidden = !isStore;
  }

  function resetPluginForm() {
    el.pluginEditId.value = "";
    el.pluginNameInput.value = "";
    el.pluginSlugInput.value = "";
    el.pluginKindSelect.value = "prompt";
    el.pluginScopeSelect.value = "both";
    el.pluginDescInput.value = "";
    el.pluginInstructionsInput.value = "";
    el.pluginAlwaysActiveInput.checked = true;
    el.pluginKnowledgeInput.value = "";
    el.pluginUrlInput.value = "";
    el.pluginMethodSelect.value = "GET";
    el.pluginHeadersInput.value = "";
    el.pluginSaveBtn.textContent = "Add Plugin";
    el.pluginCancelEditBtn.hidden = true;
    setPluginFeedback("");
    syncPluginKindFields();
  }

  function fillPluginForm(p) {
    const cfg = p.config || {};
    el.pluginEditId.value = p.id || "";
    el.pluginNameInput.value = p.name || "";
    el.pluginSlugInput.value = p.slug || "";
    el.pluginKindSelect.value = p.kind || "prompt";
    el.pluginScopeSelect.value = cfg.mode_scope || "both";
    el.pluginDescInput.value = p.description || "";
    el.pluginInstructionsInput.value = cfg.instructions || "";
    el.pluginAlwaysActiveInput.checked = cfg.always_active !== false;
    el.pluginKnowledgeInput.value = cfg.content || "";
    el.pluginUrlInput.value = cfg.url || "";
    el.pluginMethodSelect.value = cfg.method || "GET";
    el.pluginHeadersInput.value = cfg.headers && Object.keys(cfg.headers).length ? JSON.stringify(cfg.headers) : "";
    el.pluginSaveBtn.textContent = p.id ? "Save Changes" : "Add Plugin";
    el.pluginCancelEditBtn.hidden = !p.id;
    setPluginFeedback("");
    syncPluginKindFields();
  }

  function insertPluginCommand(slug) {
    closePluginsModal();
    el.input.value = "/" + slug + " ";
    autoResizeInput();
    syncComposerActionBtn();
    el.input.focus();
  }

  function exportPluginJson(p) {
    const payload = {
      name: p.name,
      slug: p.slug,
      kind: p.kind,
      description: p.description,
      config: p.config || {},
      enabled: !!p.enabled
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (p.slug || "plugin") + ".orbit-plugin.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderInstalledPlugins() {
    el.installedPluginsList.innerHTML = "";
    el.installedPluginsEmpty.hidden = state.plugins.length > 0;
    state.plugins.forEach((p) => {
      const card = document.createElement("div");
      card.className = "plugin-card";

      const main = document.createElement("div");
      main.className = "plugin-card-main";

      const top = document.createElement("div");
      top.className = "plugin-card-top";

      const name = document.createElement("span");
      name.className = "plugin-card-name";
      name.textContent = p.name;

      const kindBadge = document.createElement("span");
      kindBadge.className = "plugin-kind-badge";
      kindBadge.textContent = KIND_LABELS[p.kind] || p.kind;

      const slugBtn = document.createElement("button");
      slugBtn.type = "button";
      slugBtn.className = "plugin-slug-btn";
      slugBtn.textContent = "/" + p.slug;
      slugBtn.title = "Insert /" + p.slug + " into chat";
      slugBtn.addEventListener("click", () => insertPluginCommand(p.slug));

      const scope = document.createElement("span");
      scope.className = "plugin-scope-badge";
      const cfg = p.config || {};
      scope.textContent = SCOPE_LABELS[cfg.mode_scope || "both"] || "College & Personal";

      top.append(name, kindBadge, slugBtn, scope);
      main.appendChild(top);

      const desc = document.createElement("p");
      desc.className = "plugin-card-desc";
      desc.textContent = p.description || (
        p.kind === "webhook"
          ? cfg.url
          : (cfg.instructions || cfg.content || "").slice(0, 120)
      );
      main.appendChild(desc);

      const controls = document.createElement("div");
      controls.className = "plugin-card-controls";

      const switchLabel = document.createElement("label");
      switchLabel.className = "plugin-switch";
      switchLabel.title = p.enabled ? "Disable plugin" : "Enable plugin";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = !!p.enabled;
      chk.addEventListener("change", () => togglePlugin(p.id, chk.checked));
      const track = document.createElement("span");
      track.className = "plugin-switch-track";
      switchLabel.append(chk, track);

      const btns = document.createElement("div");
      btns.className = "plugin-card-btns";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-ghost btn-sm";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => { fillPluginForm(p); setPluginTab("add"); });

      const exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "btn-ghost btn-sm";
      exportBtn.textContent = "Export";
      exportBtn.addEventListener("click", () => exportPluginJson(p));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-ghost-danger btn-sm";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", () => deletePlugin(p.id));

      btns.append(editBtn, exportBtn, delBtn);
      controls.append(switchLabel, btns);
      card.append(main, controls);
      el.installedPluginsList.appendChild(card);
    });
  }

  function renderStarterStore() {
    el.starterPluginsList.innerHTML = "";
    const installedSlugs = new Set(state.plugins.map((p) => p.slug));
    state.pluginCatalog.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "plugin-card";

      const main = document.createElement("div");
      main.className = "plugin-card-main";

      const top = document.createElement("div");
      top.className = "plugin-card-top";

      const name = document.createElement("span");
      name.className = "plugin-card-name";
      name.textContent = tpl.name;

      const kindBadge = document.createElement("span");
      kindBadge.className = "plugin-kind-badge";
      kindBadge.textContent = KIND_LABELS[tpl.kind] || tpl.kind;

      const slugBadge = document.createElement("span");
      slugBadge.className = "plugin-scope-badge";
      slugBadge.textContent = "/" + tpl.slug;

      top.append(name, kindBadge, slugBadge);

      const desc = document.createElement("p");
      desc.className = "plugin-card-desc";
      desc.textContent = tpl.description;

      main.append(top, desc);

      const controls = document.createElement("div");
      controls.className = "plugin-card-controls";
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      const alreadyAdded = installedSlugs.has(tpl.slug);
      addBtn.className = alreadyAdded ? "btn-ghost btn-sm" : "btn-primary-pill btn-sm";
      addBtn.textContent = alreadyAdded ? "Added ✓" : "+ Add";
      addBtn.disabled = alreadyAdded;
      addBtn.addEventListener("click", () => installStarterPlugin(tpl.template_id));

      controls.appendChild(addBtn);
      card.append(main, controls);
      el.starterPluginsList.appendChild(card);
    });
  }

  async function refreshPlugins() {
    try {
      const res = await api("/api/plugins");
      if (!res.ok) return;
      const data = await res.json();
      state.plugins = data.plugins || [];
      state.pluginCatalog = data.catalog || [];
      updatePluginsBadge();
      renderInstalledPlugins();
      renderStarterStore();
    } catch (e) { /* ignore */ }
  }

  function openPluginsModal(initialTab) {
    el.pluginsModal.hidden = false;
    setPluginTab(initialTab || "installed");
    refreshPlugins();
  }

  function closePluginsModal() {
    if (el.pluginsModal) el.pluginsModal.hidden = true;
  }

  async function installStarterPlugin(templateId) {
    const res = await api("/api/plugins", { method: "POST", body: { template_id: templateId } });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "Could not install plugin.", true);
      return;
    }
    await refreshPlugins();
    setStatus(`Added plugin: ${data.plugin.name}`);
  }

  async function togglePlugin(id, enabled) {
    const res = await api("/api/plugins/" + id + "/toggle", { method: "POST", body: { enabled } });
    if (res.ok) await refreshPlugins();
  }

  async function deletePlugin(id) {
    const res = await api("/api/plugins/" + id, { method: "DELETE" });
    if (res.ok) await refreshPlugins();
  }

  async function submitPluginForm(e) {
    e.preventDefault();
    const editId = el.pluginEditId.value.trim();
    const kind = el.pluginKindSelect.value;
    const scope = el.pluginScopeSelect.value;
    let config = { mode_scope: scope };

    if (kind === "prompt") {
      config.instructions = el.pluginInstructionsInput.value.trim();
      config.always_active = el.pluginAlwaysActiveInput.checked;
    } else if (kind === "knowledge") {
      config.content = el.pluginKnowledgeInput.value.trim();
    } else {
      config.url = el.pluginUrlInput.value.trim();
      config.method = el.pluginMethodSelect.value;
      const rawHeaders = el.pluginHeadersInput.value.trim();
      if (rawHeaders) {
        try {
          config.headers = JSON.parse(rawHeaders);
        } catch (err) {
          setPluginFeedback("Headers must be valid JSON (e.g. {\"Accept\": \"application/json\"}).", "error");
          return;
        }
      }
    }

    const payload = {
      name: el.pluginNameInput.value.trim(),
      slug: el.pluginSlugInput.value.trim(),
      kind,
      description: el.pluginDescInput.value.trim(),
      config,
      enabled: true
    };

    el.pluginSaveBtn.disabled = true;
    setPluginFeedback("");
    try {
      const res = await api(editId ? "/api/plugins/" + editId : "/api/plugins", {
        method: editId ? "PUT" : "POST",
        body: payload
      });
      const data = await res.json();
      if (!res.ok) {
        setPluginFeedback(data.error || "Could not save plugin.", "error");
        return;
      }
      resetPluginForm();
      await refreshPlugins();
      setPluginTab("installed");
      setStatus(`Saved plugin: ${data.plugin.name}`);
    } catch (err) {
      setPluginFeedback(t("serverError"), "error");
    } finally {
      el.pluginSaveBtn.disabled = false;
    }
  }

  async function importPluginJsonFile(file) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api("/api/plugins", { method: "POST", body: parsed });
      const data = await res.json();
      if (!res.ok) {
        setPluginFeedback(data.error || "Invalid plugin JSON.", "error");
        return;
      }
      resetPluginForm();
      await refreshPlugins();
      setPluginTab("installed");
      setStatus(`Imported plugin: ${data.plugin.name}`);
    } catch (err) {
      setPluginFeedback("Could not read JSON file: " + err.message, "error");
    }
  }

  // ------------------------------------------------------------ WhatsApp integration settings
  const waState = { groups: [], filterCat: "", ready: false, pollTimer: null, syncing: false };

  function setWaFeedback(msg, kind) {
    if (!el.waFeedback) return;
    el.waFeedback.textContent = msg || "";
    el.waFeedback.className = "modal-feedback" + (kind ? " " + kind : "");
  }

  function setWaTab(tab) {
    const isGroups = tab === "groups";
    el.waTabGroupsBtn.classList.toggle("is-active", isGroups);
    el.waTabFeedBtn.classList.toggle("is-active", !isGroups);
    el.waGroupsPanel.hidden = !isGroups;
    el.waFeedPanel.hidden = isGroups;
  }

  function stopWaPoll() {
    if (waState.pollTimer) {
      clearInterval(waState.pollTimer);
      waState.pollTimer = null;
    }
  }

  function ensureWaPoll() {
    if (waState.ready || el.waModal.hidden) {
      stopWaPoll();
      return;
    }
    if (!waState.pollTimer) {
      waState.pollTimer = setInterval(() => {
        if (!el.waModal.hidden && !waState.ready) refreshWaStatus();
        else stopWaPoll();
      }, 3000);
    }
  }

  function renderWaStatusBar(data) {
    const br = data.bridge;
    const sum = data.summary || {};
    const wasReady = waState.ready;
    const ready = !!(br && br.ready);
    waState.ready = ready;

    const statusText = br
      ? (ready ? `READY${br.phone ? " · +" + br.phone : ""}` : String(br.status || "OFFLINE").toUpperCase())
      : "SERVICE OFFLINE";
    el.waConnBadge.textContent = statusText;
    el.waConnBadge.classList.toggle("is-ready", ready);

    // Disable group fetching & resync until client status is READY
    if (!waState.syncing) {
      el.waRefreshGroupsBtn.disabled = !ready;
      el.waResyncBtn.disabled = !ready;
      el.waSaveAuthBtn.disabled = !ready;
    }

    el.waDisconnectBtn.hidden = !br || br.status === "disconnected" || br.status === "auth_failure";
    const showConnect = !br || br.status === "disconnected" || br.status === "auth_failure";
    el.waReconnectBtn.hidden = !showConnect;
    el.waReconnectBtn.textContent = (!br || br.status === "disconnected") ? "Connect WhatsApp" : "Reconnect";

    const showQr = !!(br && br.status === "qr" && br.qrDataUrl);
    if (el.waQrBox && el.waQrImg) {
      el.waQrBox.hidden = !showQr;
      if (showQr) el.waQrImg.src = br.qrDataUrl;
    }
    if (showQr) {
      setWaFeedback("Scan the QR code above with WhatsApp to link your account.", "");
    } else if (!br) {
      setWaFeedback("WhatsApp service is offline. Start whatsapp-service (npm start) then click Connect WhatsApp.", "error");
    } else if (!ready && br.lastError) {
      setWaFeedback(br.lastError, "error");
    } else if (!ready && (br.status === "initializing" || br.status === "loading" || br.status === "authenticated")) {
      setWaFeedback("Connecting to WhatsApp Web using your saved session...", "");
    }

    const lastSync = sum.last_sync_at || (br && br.lastSyncAt ? br.lastSyncAt.replace("T", " ").slice(0, 19) : "Never");
    const msgCount = sum.message_count || 0;
    const mediaCount = sum.media_count || 0;
    el.waMetaText.textContent = `Last sync: ${lastSync} · ${msgCount} messages · ${mediaCount} files`;

    if (ready) {
      stopWaPoll();
      if (!wasReady && !el.waModal.hidden) {
        refreshWaGroups();
      }
    } else if (!el.waModal.hidden) {
      ensureWaPoll();
    }
  }

  function renderWaGroupsList(groups) {
    waState.groups = groups || [];
    el.waGroupsList.innerHTML = "";
    el.waGroupsEmpty.hidden = waState.groups.length > 0;
    waState.groups.forEach((g) => {
      const row = document.createElement("label");
      row.className = "wa-group-row";

      const left = document.createElement("div");
      left.className = "wa-group-left";

      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = !!g.authorized;
      chk.dataset.groupId = g.group_id;

      const info = document.createElement("div");
      const name = document.createElement("div");
      name.className = "wa-group-name";
      name.textContent = g.name || g.group_id;
      const sub = document.createElement("div");
      sub.className = "wa-group-sub";
      const parts = [
        `${g.participant_count || 0} members`,
        `${g.message_count || 0} msgs`,
        `${g.media_count || 0} files`
      ];
      if (g.last_sync_at) parts.push(`synced ${g.last_sync_at}`);
      if (g.unavailable_count) parts.push(`${g.unavailable_count} unavailable`);
      sub.textContent = parts.join(" · ");

      info.append(name, sub);
      left.append(chk, info);

      const badge = document.createElement("span");
      badge.className = "plugin-scope-badge";
      badge.textContent = g.authorized ? "Authorized" : "Excluded";

      chk.addEventListener("change", () => {
        badge.textContent = chk.checked ? "Authorized" : "Excluded";
      });

      row.append(left, badge);
      el.waGroupsList.appendChild(row);
    });
  }

  async function refreshWaStatus() {
    try {
      const resp = await api("/api/whatsapp/status");
      if (!resp.ok) {
        el.waConnBadge.textContent = `ERROR (${resp.status})`;
        setWaFeedback(`WhatsApp status check returned HTTP ${resp.status}.`, "error");
        return;
      }
      const data = await resp.json();
      renderWaStatusBar(data);
      if (data.groups && data.groups.length) renderWaGroupsList(data.groups);
    } catch (e) {
      el.waConnBadge.textContent = "UNREACHABLE";
      setWaFeedback(t("serverError"), "error");
    }
  }

  async function refreshWaGroups() {
    if (!waState.ready) return;
    el.waRefreshGroupsBtn.disabled = true;
    setWaFeedback("Loading WhatsApp groups (personal chats excluded)...");
    try {
      const resp = await api("/api/whatsapp/groups");
      const data = await resp.json();
      renderWaGroupsList(data.groups || []);
      if (data.service_error) {
        setWaFeedback(data.service_error, "error");
      } else {
        setWaFeedback(`Loaded ${(data.groups || []).length} WhatsApp groups.`, "ok");
      }
      await refreshWaStatus();
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    } finally {
      el.waRefreshGroupsBtn.disabled = !waState.ready;
    }
  }

  async function saveAndSyncWaGroups() {
    const selected = [];
    el.waGroupsList.querySelectorAll("input[type='checkbox']").forEach((chk) => {
      if (chk.checked) {
        const g = waState.groups.find((item) => item.group_id === chk.dataset.groupId);
        selected.push({ id: chk.dataset.groupId, name: g ? g.name : chk.dataset.groupId, participantCount: g ? g.participant_count : 0 });
      }
    });

    el.waSaveAuthBtn.disabled = true;
    setWaFeedback("Saving group permissions...");
    try {
      const authResp = await api("/api/whatsapp/authorize", { method: "POST", body: { groups: selected } });
      const authData = await authResp.json();
      if (!authResp.ok) {
        setWaFeedback(authData.error || "Could not authorize groups.", "error");
        return;
      }
      if (!selected.length) {
        await refreshWaStatus();
        setWaFeedback("Updated group permissions (all groups excluded).", "ok");
        return;
      }
      await resyncWaGroups();
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    } finally {
      el.waSaveAuthBtn.disabled = false;
    }
  }

  async function resyncWaGroups() {
    if (!waState.ready) return;
    waState.syncing = true;
    el.waResyncBtn.disabled = true;
    el.waRefreshGroupsBtn.disabled = true;
    el.waSaveAuthBtn.disabled = true;
    setWaFeedback("Syncing historical messages, PDFs & images from authorized college groups...");
    try {
      const resp = await api("/api/whatsapp/sync", { method: "POST", body: { limit: 35 } });
      const data = await resp.json();
      if (!resp.ok) {
        setWaFeedback(data.error || "Sync failed.", "error");
        return;
      }
      renderWaGroupsList(data.groups || []);
      await refreshWaStatus();
      let msg = `Synced ${data.inserted_messages || 0} new message(s) and ${data.inserted_media || 0} new file(s).`;
      if (Array.isArray(data.unavailable) && data.unavailable.length) {
        const details = data.unavailable.map((u) => `${u.group} (${u.count}: ${u.notes})`).join("; ");
        msg += ` Unavailable items: ${details}`;
      }
      setWaFeedback(msg, "ok");
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    } finally {
      waState.syncing = false;
      el.waResyncBtn.disabled = !waState.ready;
      el.waRefreshGroupsBtn.disabled = !waState.ready;
      el.waSaveAuthBtn.disabled = !waState.ready;
    }
  }

  async function disconnectWa() {
    el.waDisconnectBtn.disabled = true;
    try {
      const resp = await api("/api/whatsapp/disconnect", { method: "POST" });
      const data = await resp.json();
      if (!resp.ok) setWaFeedback(data.error || "Disconnect failed.", "error");
      else setWaFeedback("Disconnected WhatsApp client (saved LocalAuth session preserved).", "ok");
      await refreshWaStatus();
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    } finally {
      el.waDisconnectBtn.disabled = false;
    }
  }

  async function reconnectWa() {
    el.waReconnectBtn.disabled = true;
    try {
      const resp = await api("/api/whatsapp/reconnect", { method: "POST" });
      const data = await resp.json();
      if (!resp.ok) setWaFeedback(data.error || "Reconnect failed.", "error");
      else setWaFeedback("Connecting WhatsApp Web client...", "");
      ensureWaPoll();
      setTimeout(refreshWaStatus, 1500);
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    } finally {
      el.waReconnectBtn.disabled = false;
    }
  }

  async function loadWaFeed(cat) {
    el.waFeedMediaList.innerHTML = "";
    el.waFeedMsgsList.innerHTML = "";
    try {
      const q = cat ? `?category=${encodeURIComponent(cat)}` : "";
      const resp = await api("/api/whatsapp/feed" + q);
      const data = await resp.json();
      const media = data.media || [];
      if (media.length && (!cat || cat === "study_material")) {
        el.waFeedMediaList.appendChild(createResourceCards(media));
      }
      const msgs = data.messages || [];
      if (!msgs.length && !media.length) {
        const empty = document.createElement("div");
        empty.className = "plugin-empty";
        empty.textContent = "No synced messages in this category yet. Authorize college groups and click Resync.";
        el.waFeedMsgsList.appendChild(empty);
        return;
      }
      msgs.forEach((m) => {
        const card = document.createElement("div");
        card.className = "wa-feed-card";
        const head = document.createElement("div");
        head.className = "wa-feed-head";
        const leftSpan = document.createElement("span");
        const strongGroup = document.createElement("strong");
        strongGroup.textContent = m.group_name || "Group";
        leftSpan.append(strongGroup, document.createTextNode(m.sender_name ? ` · ${m.sender_name}` : ""));
        const rightSpan = document.createElement("span");
        rightSpan.textContent = `${m.category || "general"} · ${m.sent_at || ""}`;
        head.append(leftSpan, rightSpan);
        const body = document.createElement("p");
        body.className = "wa-feed-body";
        body.textContent = m.body || "";
        card.append(head, body);
        el.waFeedMsgsList.appendChild(card);
      });
    } catch (e) {
      setWaFeedback(t("serverError"), "error");
    }
  }

  async function openWaModal() {
    el.waModal.hidden = false;
    setWaTab("groups");
    setWaFeedback("");
    waState.ready = false;
    await refreshWaStatus();
    if (waState.ready) {
      await refreshWaGroups();
    }
  }

  function closeWaModal() {
    stopWaPoll();
    if (el.waModal) el.waModal.hidden = true;
  }

  // ------------------------------------------------------------ start
  (async function init() {
    applyThemeUI();
    initOrb();
    el.langSelect.value = state.lang;
    applyLanguageText();
    syncComposerActionBtn();
    await refreshConfig();
    await refreshPlugins();
    showWelcome();
    await refreshSessions();

    const known = state.sessions.find((s) => s.id === state.sessionId);
    if (known) await openSession(known.id);
    else if (state.sessions.length) await openSession(state.sessions[0].id);
    else await startFreshChat();
  })();
})();
