/* College + Personal Hybrid Chatbot - browser logic
 * Modes .............. College Assistant (FAQ + Gemini RAG) / Personal Assistant (Gemini)
 * Voice input ........ Web Speech API (SpeechRecognition)   - Chrome / Edge / Safari
 * Read replies aloud . Web Speech API (speechSynthesis)
 * Languages .......... English, Kannada, Hindi, Marathi
 * History ............ stored on the server (SQLite), listed in the sidebar
 */
(function () {
  "use strict";

  // ------------------------------------------------------------ UI text in every language
  const UI = {
    en: {
      sub: "Student & Personal Assistant", newChat: "New chat", history: "Chat history", noHistory: "No chats yet",
      language: "Language", modeCollege: "College", modePersonal: "Personal",
      placeholderCollege: "Ask about admissions, fees, exams...",
      placeholderPersonal: "Ask anything for personal work, study, or code...",
      send: "Send", clear: "Clear chat", download: "Download",
      speakOn: "Read aloud: on", speakOff: "Read aloud: off",
      welcomeCollegeTitle: "College Assistant",
      welcomeCollegeText: "Ask about admissions, courses, fees, exams, hostel or placements. Type your question or tap the microphone.",
      welcomePersonalTitle: "Personal AI Assistant",
      welcomePersonalText: "Ask for help with writing, studying, coding, summaries, or daily tasks. I remember the conversation in this chat.",
      listening: "Listening... speak now", thinking: "Typing...",
      confirmClear: "Clear all messages in this chat?", cleared: "Chat cleared.",
      emptyDownload: "This chat is empty, so there is nothing to download.", downloaded: "Transcript downloaded.",
      noVoice: "Voice input is not supported in this browser. Please use Chrome, Edge or Safari.",
      micDenied: "Microphone access was blocked. Allow the microphone in your browser settings and try again.",
      noSpeech: "I did not hear anything. Tap the microphone and try again.",
      voiceLang: "This browser cannot recognise speech in the selected language. Try typing instead.",
      voiceError: "Voice input failed. Check your internet connection and try again.",
      serverError: "Could not reach the server. Make sure the app is running.", newTitle: "New chat",
      deleteChat: "Delete this chat", confirmDelete: "Delete this chat permanently?",
      aiConnected: "Gemini AI: Connected", aiNotSet: "AI Setup: Add Key",
      aiNeedKeyPersonal: "Add your free Gemini API key in 'AI Setup' (sidebar) to use Personal mode."
    },
    kn: {
      sub: "ವಿದ್ಯಾರ್ಥಿ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯಕ", newChat: "ಹೊಸ ಚಾಟ್", history: "ಚಾಟ್ ಇತಿಹಾಸ", noHistory: "ಇನ್ನೂ ಚಾಟ್‌ಗಳಿಲ್ಲ",
      language: "ಭಾಷೆ", modeCollege: "ಕಾಲೇಜು", modePersonal: "ವೈಯಕ್ತಿಕ",
      placeholderCollege: "ಪ್ರವೇಶ, ಶುಲ್ಕ, ಪರೀಕ್ಷೆ ಬಗ್ಗೆ ಕೇಳಿ...",
      placeholderPersonal: "ವೈಯಕ್ತಿಕ ಕೆಲಸ, ಅಧ್ಯಯನ ಅಥವಾ ಕೋಡ್ ಬಗ್ಗೆ ಕೇಳಿ...",
      send: "ಕಳುಹಿಸಿ", clear: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಿ", download: "ಡೌನ್‌ಲೋಡ್",
      speakOn: "ಓದಿ ಹೇಳು: ಆನ್", speakOff: "ಓದಿ ಹೇಳು: ಆಫ್",
      welcomeCollegeTitle: "ಕಾಲೇಜು ಸಹಾಯಕ",
      welcomeCollegeText: "ಪ್ರವೇಶ, ಕೋರ್ಸ್‌ಗಳು, ಶುಲ್ಕ, ಪರೀಕ್ಷೆ, ಹಾಸ್ಟೆಲ್ ಅಥವಾ ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಬಗ್ಗೆ ಕೇಳಿ. ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ.",
      welcomePersonalTitle: "ವೈಯಕ್ತಿಕ AI ಸಹಾಯಕ",
      welcomePersonalText: "ಬರವಣಿಗೆ, ಅಧ್ಯಯನ, ಕೋಡಿಂಗ್ ಅಥವಾ ದೈನಂದಿನ ಕೆಲಸಗಳಿಗೆ ಸಹಾಯ ಕೇಳಿ. ಈ ಚಾಟ್‌ನ ಹಿಂದಿನ ಮಾತುಗಳನ್ನು ನಾನು ನೆನಪಿಟ್ಟುಕೊಳ್ಳುತ್ತೇನೆ.",
      listening: "ಆಲಿಸುತ್ತಿದ್ದೇನೆ... ಈಗ ಮಾತನಾಡಿ", thinking: "ಟೈಪ್ ಮಾಡುತ್ತಿದ್ದೇನೆ...",
      confirmClear: "ಈ ಚಾಟ್‌ನ ಎಲ್ಲಾ ಸಂದೇಶಗಳನ್ನು ಅಳಿಸಬೇಕೆ?", cleared: "ಚಾಟ್ ತೆರವುಗೊಳಿಸಲಾಗಿದೆ.",
      emptyDownload: "ಈ ಚಾಟ್ ಖಾಲಿಯಾಗಿದೆ, ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಏನೂ ಇಲ್ಲ.", downloaded: "ಚಾಟ್ ಪ್ರತಿ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ.",
      noVoice: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ. Chrome, Edge ಅಥವಾ Safari ಬಳಸಿ.",
      micDenied: "ಮೈಕ್ರೊಫೋನ್ ಪ್ರವೇಶ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ.",
      noSpeech: "ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      voiceLang: "ಆಯ್ದ ಭಾಷೆಯ ಧ್ವನಿಯನ್ನು ಈ ಬ್ರೌಸರ್ ಗುರುತಿಸುವುದಿಲ್ಲ. ಟೈಪ್ ಮಾಡಿ.",
      voiceError: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ವಿಫಲವಾಯಿತು. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ.",
      serverError: "ಸರ್ವರ್ ತಲುಪಲಾಗಲಿಲ್ಲ. ಆ್ಯಪ್ ಚಾಲನೆಯಲ್ಲಿದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.", newTitle: "ಹೊಸ ಚಾಟ್",
      deleteChat: "ಈ ಚಾಟ್ ಅಳಿಸಿ", confirmDelete: "ಈ ಚಾಟ್ ಅನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೆ?",
      aiConnected: "Gemini AI: ಸಂಪರ್ಕಿತ", aiNotSet: "AI ಸೆಟಪ್: ಕೀ ಸೇರಿಸಿ",
      aiNeedKeyPersonal: "ವೈಯಕ್ತಿಕ ಮೋಡ್ ಬಳಸಲು ಸೈಡ್‌ಬಾರ್‌ನಲ್ಲಿರುವ 'AI ಸೆಟಪ್' ನಲ್ಲಿ Gemini API ಕೀ ಸೇರಿಸಿ."
    },
    hi: {
      sub: "छात्र एवं व्यक्तिगत सहायक", newChat: "नई चैट", history: "चैट इतिहास", noHistory: "अभी कोई चैट नहीं",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "व्यक्तिगत",
      placeholderCollege: "प्रवेश, फीस, परीक्षा के बारे में पूछें...",
      placeholderPersonal: "व्यक्तिगत काम, पढ़ाई या कोड के बारे में पूछें...",
      send: "भेजें", clear: "चैट साफ़ करें", download: "डाउनलोड",
      speakOn: "पढ़कर सुनाएँ: चालू", speakOff: "पढ़कर सुनाएँ: बंद",
      welcomeCollegeTitle: "कॉलेज सहायक",
      welcomeCollegeText: "प्रवेश, कोर्स, फीस, परीक्षा, हॉस्टल या प्लेसमेंट के बारे में पूछें। टाइप करें या माइक दबाएँ।",
      welcomePersonalTitle: "व्यक्तिगत AI सहायक",
      welcomePersonalText: "लिखने, पढ़ाई, कोडिंग या रोज़मर्रा के कामों में मदद माँगें। मुझे इस चैट की पिछली बातें याद रहेंगी।",
      listening: "सुन रहा हूँ... अब बोलिए", thinking: "टाइप कर रहा हूँ...",
      confirmClear: "इस चैट के सभी संदेश हटाएँ?", cleared: "चैट साफ़ हो गई।",
      emptyDownload: "यह चैट खाली है, डाउनलोड करने के लिए कुछ नहीं है।", downloaded: "चैट ट्रांसक्रिप्ट डाउनलोड हो गया।",
      noVoice: "इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। Chrome, Edge या Safari इस्तेमाल करें।",
      micDenied: "माइक्रोफ़ोन की अनुमति रोकी गई है। ब्राउज़र सेटिंग में अनुमति दें।",
      noSpeech: "कुछ सुनाई नहीं दिया। माइक दबाकर फिर कोशिश करें।",
      voiceLang: "यह ब्राउज़र चुनी हुई भाषा की आवाज़ नहीं पहचान सकता। टाइप करें।",
      voiceError: "वॉइस इनपुट विफल रहा। इंटरनेट जाँचें।",
      serverError: "सर्वर तक नहीं पहुँच सके। जाँचें कि ऐप चल रहा है।", newTitle: "नई चैट",
      deleteChat: "यह चैट हटाएँ", confirmDelete: "क्या यह चैट हमेशा के लिए हटानी है?",
      aiConnected: "Gemini AI: जुड़ा हुआ है", aiNotSet: "AI सेटअप: कुंजी जोड़ें",
      aiNeedKeyPersonal: "व्यक्तिगत मोड के लिए साइडबार में 'AI सेटअप' खोलकर मुफ़्त Gemini API कुंजी जोड़ें।"
    },
    mr: {
      sub: "विद्यार्थी व वैयक्तिक सहाय्यक", newChat: "नवीन चॅट", history: "चॅट इतिहास", noHistory: "अजून चॅट नाहीत",
      language: "भाषा", modeCollege: "कॉलेज", modePersonal: "वैयक्तिक",
      placeholderCollege: "प्रवेश, फी, परीक्षा याबद्दल विचारा...",
      placeholderPersonal: "वैयक्तिक काम, अभ्यास किंवा कोडबद्दल विचारा...",
      send: "पाठवा", clear: "चॅट साफ करा", download: "डाउनलोड",
      speakOn: "वाचून दाखवा: चालू", speakOff: "वाचून दाखवा: बंद",
      welcomeCollegeTitle: "कॉलेज सहाय्यक",
      welcomeCollegeText: "प्रवेश, अभ्यासक्रम, फी, परीक्षा, वसतिगृह किंवा प्लेसमेंटबद्दल विचारा. टाइप करा किंवा माइक दाबा.",
      welcomePersonalTitle: "वैयक्तिक AI सहाय्यक",
      welcomePersonalText: "लेखन, अभ्यास, कोडिंग किंवा दैनंदिन कामांसाठी मदत विचारा. या चॅटमधील मागील संवाद मला लक्षात राहतो.",
      listening: "ऐकत आहे... आता बोला", thinking: "टाइप करत आहे...",
      confirmClear: "या चॅटमधील सर्व संदेश काढायचे?", cleared: "चॅट साफ केली.",
      emptyDownload: "ही चॅट रिकामी आहे, डाउनलोड करण्यासाठी काही नाही.", downloaded: "चॅट ट्रान्सक्रिप्ट डाउनलोड झाले.",
      noVoice: "या ब्राउझरमध्ये व्हॉइस इनपुट समर्थित नाही. Chrome, Edge किंवा Safari वापरा.",
      micDenied: "मायक्रोफोनची परवानगी नाकारली आहे. ब्राउझर सेटिंग्जमध्ये परवानगी द्या.",
      noSpeech: "काही ऐकू आले नाही. माइक दाबून पुन्हा प्रयत्न करा.",
      voiceLang: "हा ब्राउझर निवडलेल्या भाषेतील आवाज ओळखू शकत नाही. टाइप करा.",
      voiceError: "व्हॉइस इनपुट अयशस्वी. इंटरनेट तपासा.",
      serverError: "सर्व्हरशी संपर्क होऊ शकला नाही. अॅप सुरू आहे का ते तपासा.", newTitle: "नवीन चॅट",
      deleteChat: "ही चॅट काढा", confirmDelete: "ही चॅट कायमची काढायची?",
      aiConnected: "Gemini AI: जोडलेले", aiNotSet: "AI सेटअप: की जोडा",
      aiNeedKeyPersonal: "वैयक्तिक मोडसाठी साइडबारमधील 'AI सेटअप' मध्ये मोफत Gemini API की जोडा."
    }
  };

  // ------------------------------------------------------------ state
  const $ = (id) => document.getElementById(id);
  const el = {
    app: $("app"), menuBtn: $("menuBtn"), newChat: $("newChatBtn"), historyList: $("historyList"),
    historyTitle: $("historyTitle"), brandSub: $("brandSub"), chatTitle: $("chatTitle"),
    modeCollegeBtn: $("modeCollegeBtn"), modePersonalBtn: $("modePersonalBtn"),
    langSelect: $("langSelect"), langLabel: $("langLabel"), speakBtn: $("speakBtn"),
    downloadBtn: $("downloadBtn"), clearBtn: $("clearBtn"), messages: $("messages"), chips: $("chips"),
    composer: $("composer"), input: $("input"), send: $("sendBtn"), mic: $("micBtn"), status: $("status"),
    aiSetupBtn: $("aiSetupBtn"), aiDot: $("aiDot"), aiStatusText: $("aiStatusText"),
    aiModal: $("aiModal"), aiCloseBtn: $("aiCloseBtn"), aiCancelBtn: $("aiCancelBtn"),
    aiKeyForm: $("aiKeyForm"), aiKeyInput: $("aiKeyInput"), aiKeyMeta: $("aiKeyMeta"),
    aiFeedback: $("aiFeedback"), aiSaveBtn: $("aiSaveBtn"), aiRemoveBtn: $("aiRemoveBtn")
  };

  const state = {
    clientId: localStorage.getItem("clientId") || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
    sessionId: localStorage.getItem("sessionId") || null,
    lang: localStorage.getItem("lang") || "en",
    mode: localStorage.getItem("mode") === "personal" ? "personal" : "college",
    speak: localStorage.getItem("speak") === "1",
    aiConfigured: false,
    maskedKey: "",
    modelName: "",
    sessions: [],
    busy: false
  };
  localStorage.setItem("clientId", state.clientId);
  if (!UI[state.lang]) state.lang = "en";

  const t = (key) => UI[state.lang][key] || UI.en[key];

  // ------------------------------------------------------------ helpers
  async function api(path, options) {
    const opts = Object.assign({}, options);
    opts.headers = Object.assign({ "X-Client-Id": state.clientId }, opts.headers || {});
    if (opts.body && typeof opts.body !== "string") {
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

  function scrollDown() { el.messages.scrollTop = el.messages.scrollHeight; }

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
          const isList = lines.every((l) => /^[-*]\s+/.test(l.trim()));
          if (isList) {
            const ul = document.createElement("ul");
            lines.forEach((l) => {
              const li = document.createElement("li");
              appendInlineFormatted(li, l.trim().replace(/^[-*]\s+/, ""));
              ul.appendChild(li);
            });
            bubble.appendChild(ul);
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

  // ------------------------------------------------------------ rendering
  function applyModeUI() {
    el.modeCollegeBtn.setAttribute("aria-pressed", state.mode === "college" ? "true" : "false");
    el.modePersonalBtn.setAttribute("aria-pressed", state.mode === "personal" ? "true" : "false");
    el.input.placeholder = state.mode === "personal" ? t("placeholderPersonal") : t("placeholderCollege");
  }

  function applyAIStatusUI() {
    el.aiDot.classList.toggle("ready", state.aiConfigured);
    el.aiStatusText.textContent = state.aiConfigured ? t("aiConnected") : t("aiNotSet");
    el.aiKeyMeta.textContent = state.aiConfigured
      ? `Active key: ${state.maskedKey} (${state.modelName || "gemini-2.5-flash"})`
      : "No key configured yet. College FAQ works without a key.";
    el.aiRemoveBtn.hidden = !state.aiConfigured;
  }

  function applyLanguageText() {
    document.documentElement.lang = state.lang;
    el.brandSub.textContent = t("sub");
    el.newChat.textContent = t("newChat");
    el.historyTitle.textContent = t("history");
    el.langLabel.textContent = t("language");
    el.modeCollegeBtn.textContent = t("modeCollege");
    el.modePersonalBtn.textContent = t("modePersonal");
    el.send.textContent = t("send");
    el.clearBtn.textContent = t("clear");
    el.downloadBtn.textContent = t("download");
    el.mic.setAttribute("aria-label", t("listening"));
    applyModeUI();
    applyAIStatusUI();
    updateSpeakButton();
  }

  function updateSpeakButton() {
    el.speakBtn.textContent = state.speak ? t("speakOn") : t("speakOff");
    el.speakBtn.setAttribute("aria-pressed", state.speak ? "true" : "false");
  }

  function addMessage(role, text, time) {
    const wrap = document.createElement("div");
    wrap.className = "msg " + role;
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (role === "bot") {
      renderBotText(bubble, text);
    } else {
      bubble.textContent = text;
    }
    const stamp = document.createElement("div");
    stamp.className = "time";
    stamp.textContent = nowLabel(time);
    wrap.append(bubble, stamp);
    el.messages.appendChild(wrap);
    scrollDown();
    return wrap;
  }

  function showWelcome() {
    el.messages.innerHTML = "";
    const box = document.createElement("div");
    box.className = "welcome";
    const h = document.createElement("h2");
    h.textContent = state.mode === "personal" ? t("welcomePersonalTitle") : t("welcomeCollegeTitle");
    const p = document.createElement("p");
    p.textContent = state.mode === "personal" ? t("welcomePersonalText") : t("welcomeCollegeText");
    box.append(h, p);
    el.messages.appendChild(box);
  }

  async function loadChips() {
    el.chips.innerHTML = "";
    try {
      const res = await api("/api/suggestions?lang=" + state.lang + "&mode=" + state.mode);
      const items = await res.json();
      items.forEach((s) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = s.label;
        b.addEventListener("click", () => sendMessage(s.label, s.hint_en));
        el.chips.appendChild(b);
      });
    } catch (e) { /* chips are optional */ }
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    if (!state.sessions.length) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = t("noHistory");
      el.historyList.appendChild(li);
      return;
    }
    state.sessions.forEach((s) => {
      const li = document.createElement("li");
      if (s.id === state.sessionId) li.classList.add("active");

      const open = document.createElement("button");
      open.type = "button";
      open.className = "open";

      const titleSpan = document.createElement("span");
      titleSpan.className = "open-title";
      titleSpan.textContent = s.title === "New chat" ? t("newTitle") : s.title;

      const pill = document.createElement("span");
      const m = s.mode === "personal" ? "personal" : "college";
      pill.className = "mode-pill " + m;
      pill.textContent = m === "personal" ? t("modePersonal") : t("modeCollege");

      open.append(titleSpan, pill);
      open.addEventListener("click", () => { openSession(s.id); el.app.classList.remove("menu-open"); });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "\u00d7";
      del.setAttribute("aria-label", t("deleteChat"));
      del.title = t("deleteChat");
      del.addEventListener("click", () => deleteChat(s.id));

      li.append(open, del);
      el.historyList.appendChild(li);
    });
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
      state.maskedKey = cfg.masked_key || "";
      state.modelName = cfg.model || "";
      applyAIStatusUI();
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
    if (!msgs.length) showWelcome();
    msgs.forEach((m) => addMessage(m.role, m.text, m.created_at));
    el.chips.style.display = msgs.length ? "none" : "";
    await loadChips();
    setStatus("");
    await refreshSessions();
  }

  async function startFreshChat() {
    const empty = state.sessions.find((s) => s.message_count === 0 && (s.mode || "college") === state.mode);
    if (empty) { await openSession(empty.id); return; }
    await createSession();
    showWelcome();
    el.chips.style.display = "";
    await loadChips();
    await refreshSessions();
  }

  async function switchMode(newMode) {
    if (newMode !== "college" && newMode !== "personal") return;
    if (state.mode === newMode) return;
    state.mode = newMode;
    localStorage.setItem("mode", state.mode);
    applyModeUI();

    if (state.mode === "personal" && !state.aiConfigured) {
      setStatus(t("aiNeedKeyPersonal"), true);
    } else {
      setStatus("");
    }

    if (state.sessionId) {
      await api("/api/sessions/" + state.sessionId + "/mode", {
        method: "POST",
        body: { mode: state.mode }
      });
    }
    if (el.messages.querySelector(".welcome")) {
      showWelcome();
    }
    await loadChips();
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
  async function sendMessage(text, hintEn) {
    text = (text || "").trim();
    if (!text || state.busy) return;
    if (state.mode === "personal" && !state.aiConfigured) {
      setStatus(t("aiNeedKeyPersonal"), true);
      openAIModal();
      return;
    }

    state.busy = true;
    el.send.disabled = true;
    setStatus("");

    if (!state.sessionId) await createSession();
    el.messages.querySelector(".welcome")?.remove();
    el.chips.style.display = "none";
    addMessage("user", text);
    el.input.value = "";

    const typing = addMessage("bot", t("thinking"));
    typing.classList.add("typing");

    try {
      const res = await api("/api/chat", {
        method: "POST",
        body: {
          session_id: state.sessionId,
          message: text,
          lang: state.lang,
          mode: state.mode,
          hint_en: hintEn || ""
        }
      });
      const data = await res.json();
      typing.remove();
      if (!res.ok) {
        setStatus(data.error || t("serverError"), true);
      } else {
        addMessage("bot", data.reply);
        speakText(data.reply);
        await refreshSessions();
      }
    } catch (e) {
      typing.remove();
      setStatus(t("serverError"), true);
    } finally {
      state.busy = false;
      el.send.disabled = false;
      el.input.focus();
    }
  }

  // ------------------------------------------------------------ clear + download
  async function clearChat() {
    if (!state.sessionId) return;
    if (!window.confirm(t("confirmClear"))) return;
    await api("/api/sessions/" + state.sessionId + "/clear", { method: "POST" });
    showWelcome();
    el.chips.style.display = "";
    stopSpeaking();
    setStatus(t("cleared"));
    await refreshSessions();
  }

  async function downloadChat() {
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

  // ------------------------------------------------------------ AI key modal
  function openAIModal() {
    el.aiFeedback.textContent = "";
    el.aiFeedback.className = "modal-feedback";
    el.aiKeyInput.value = "";
    applyAIStatusUI();
    el.aiModal.hidden = false;
    el.aiKeyInput.focus();
  }

  function closeAIModal() {
    el.aiModal.hidden = true;
  }

  async function saveAIKey(key) {
    el.aiSaveBtn.disabled = true;
    el.aiRemoveBtn.disabled = true;
    el.aiFeedback.textContent = key ? "Testing key with Gemini..." : "Removing key...";
    el.aiFeedback.className = "modal-feedback";
    try {
      const res = await api("/api/config", { method: "POST", body: { api_key: key } });
      const data = await res.json();
      if (!res.ok) {
        el.aiFeedback.textContent = data.error || "Failed to save key.";
        el.aiFeedback.className = "modal-feedback error";
      } else {
        state.aiConfigured = !!data.ai_configured;
        state.maskedKey = data.masked_key || "";
        state.modelName = data.model || "";
        applyAIStatusUI();
        el.aiFeedback.textContent = state.aiConfigured ? "Gemini AI connected and saved!" : "API key removed.";
        el.aiFeedback.className = "modal-feedback ok";
        setStatus("");
        setTimeout(closeAIModal, 700);
      }
    } catch (e) {
      el.aiFeedback.textContent = t("serverError");
      el.aiFeedback.className = "modal-feedback error";
    } finally {
      el.aiSaveBtn.disabled = false;
      el.aiRemoveBtn.disabled = false;
    }
  }

  // ------------------------------------------------------------ voice input
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;

  function speechLocale() {
    return el.langSelect.selectedOptions[0].dataset.speech || "en-IN";
  }

  function stopListening() {
    listening = false;
    el.mic.setAttribute("aria-pressed", "false");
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
      el.mic.setAttribute("aria-pressed", "true");
      setStatus(t("listening"));
    };
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece; else interim += piece;
      }
      el.input.value = (finalText + interim).trim();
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

  // ------------------------------------------------------------ read replies aloud
  function stripMarkdownForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " code block ")
      .replace(/[`*_#]/g, "");
  }

  function speakText(text) {
    if (!state.speak || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
    u.lang = speechLocale();
    window.speechSynthesis.speak(u);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  // ------------------------------------------------------------ events
  el.composer.addEventListener("submit", (e) => { e.preventDefault(); sendMessage(el.input.value); });
  el.newChat.addEventListener("click", async () => { await startFreshChat(); el.app.classList.remove("menu-open"); });
  el.clearBtn.addEventListener("click", clearChat);
  el.downloadBtn.addEventListener("click", downloadChat);
  el.mic.addEventListener("click", toggleMic);
  el.menuBtn.addEventListener("click", () => el.app.classList.toggle("menu-open"));
  el.modeCollegeBtn.addEventListener("click", () => switchMode("college"));
  el.modePersonalBtn.addEventListener("click", () => switchMode("personal"));

  el.aiSetupBtn.addEventListener("click", openAIModal);
  el.aiCloseBtn.addEventListener("click", closeAIModal);
  el.aiCancelBtn.addEventListener("click", closeAIModal);
  el.aiModal.addEventListener("click", (e) => { if (e.target === el.aiModal) closeAIModal(); });
  el.aiKeyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = el.aiKeyInput.value.trim();
    if (!val) {
      el.aiFeedback.textContent = "Please paste your Gemini API key.";
      el.aiFeedback.className = "modal-feedback error";
      return;
    }
    saveAIKey(val);
  });
  el.aiRemoveBtn.addEventListener("click", () => saveAIKey(""));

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
    await loadChips();
    if (el.messages.querySelector(".welcome")) showWelcome();
    await refreshSessions();
  });

  // ------------------------------------------------------------ start
  (async function init() {
    el.langSelect.value = state.lang;
    applyLanguageText();
    await refreshConfig();
    showWelcome();
    await loadChips();
    await refreshSessions();

    const known = state.sessions.find((s) => s.id === state.sessionId);
    if (known) await openSession(known.id);
    else if (state.sessions.length) await openSession(state.sessions[0].id);
    else await startFreshChat();
  })();
})();
