"""Academic entity extraction, session memory merging, and study-search intent detection."""
import re

SUBJECT_ALIASES = {
    "dbms": "Database Management System",
    "database management system": "Database Management System",
    "database management systems": "Database Management System",
    "os": "Operating Systems",
    "operating system": "Operating Systems",
    "operating systems": "Operating Systems",
    "cn": "Computer Networks",
    "computer network": "Computer Networks",
    "computer networks": "Computer Networks",
    "dsa": "Data Structures and Applications",
    "data structures": "Data Structures and Applications",
    "data structure": "Data Structures and Applications",
    "ada": "Analysis and Design of Algorithms",
    "algorithms": "Analysis and Design of Algorithms",
    "daa": "Design and Analysis of Algorithms",
    "toc": "Theory of Computation",
    "atc": "Automata Theory and Computability",
    "automata": "Automata Theory and Computability",
    "se": "Software Engineering",
    "software engineering": "Software Engineering",
    "ai": "Artificial Intelligence",
    "artificial intelligence": "Artificial Intelligence",
    "ml": "Machine Learning",
    "machine learning": "Machine Learning",
    "dl": "Deep Learning",
    "deep learning": "Deep Learning",
    "cc": "Cloud Computing",
    "cloud computing": "Cloud Computing",
    "bda": "Big Data Analytics",
    "big data": "Big Data Analytics",
    "cns": "Cryptography and Network Security",
    "cyber security": "Cyber Security",
    "web technology": "Web Technology",
    "oops": "Object Oriented Programming",
    "oop": "Object Oriented Programming",
    "java": "Object Oriented Programming with Java",
    "python": "Python Programming",
    "microcontroller": "Microcontrollers and Embedded Systems",
    "mc": "Microcontrollers",
    "ddco": "Digital Design and Computer Organization",
    "coa": "Computer Organization and Architecture",
    "compiler design": "Compiler Design",
    "cd": "Compiler Design",
    "computer graphics": "Computer Graphics",
    "iot": "Internet of Things",
    "blockchain": "Blockchain Technology",
    "maths": "Engineering Mathematics",
    "mathematics": "Engineering Mathematics",
    "m1": "Engineering Mathematics I",
    "m2": "Engineering Mathematics II",
    "m3": "Engineering Mathematics III",
    "m4": "Engineering Mathematics IV",
    "physics": "Engineering Physics",
    "chemistry": "Engineering Chemistry",
}

KNOWN_VTU_CODES = {
    "BCS301": "Mathematics for Computer Science",
    "BCS302": "Digital Design and Computer Organization",
    "BCS303": "Operating Systems",
    "BCS304": "Data Structures and Applications",
    "BCS306A": "Object Oriented Programming with Java",
    "BCS306B": "Object Oriented Programming with C++",
    "BCS401": "Analysis and Design of Algorithms",
    "BCS402": "Microcontrollers",
    "BCS403": "Database Management System",
    "BCS405A": "Discrete Mathematical Structures",
    "BCS501": "Software Engineering and Project Management",
    "BCS502": "Computer Networks",
    "BCS503": "Theory of Computation",
    "BCS515B": "Artificial Intelligence",
    "BCS601": "Cloud Computing",
    "BCS602": "Machine Learning",
    "21CS32": "Data Structures and Applications",
    "21CS33": "Analog and Digital Electronics",
    "21CS34": "Computer Organization and Architecture",
    "21CS42": "Design and Analysis of Algorithms",
    "21CS43": "Microcontroller and Embedded Systems",
    "21CS44": "Operating Systems",
    "21CS51": "Automata Theory and Compiler Design",
    "21CS52": "Computer Networks",
    "21CS53": "Database Management Systems",
    "21CS54": "Artificial Intelligence and Machine Learning",
    "21CS61": "Software Engineering and Project Management",
    "21CS62": "Fullstack Development",
    "21CS63": "Computer Graphics and Fundamentals of Image Processing",
}

_CODE_RE = re.compile(
    r"\b((?:1[578]|2[12])[A-Z]{2,4}[0-9]{2,3}[A-Z]?|B[A-Z]{2,4}[0-9]{3}[A-Z]?)\b",
    re.IGNORECASE,
)
_SCHEME_RE = re.compile(r"\b(20(?:15|17|18|21|22|24))\s*(?:scheme|batch|cbcs)?\b", re.IGNORECASE)
_SEM_RE = re.compile(
    r"\b(?:sem(?:ester)?\s*[-:]?\s*([1-8])|([1-8])(?:st|nd|rd|th)?\s*sem(?:ester)?)\b",
    re.IGNORECASE,
)
_MOD_RE = re.compile(
    r"\b(?:mod(?:ule)?|unit|chapter)\s*[-:]?\s*([1-5])\b|\bm([1-5])\b",
    re.IGNORECASE,
)

MATERIAL_PATTERNS = [
    ("pyq", re.compile(r"\b(?:pyq|previous\s*year|question\s*papers?|old\s*papers?|qp)\b", re.IGNORECASE)),
    ("model_paper", re.compile(r"\b(?:model\s*(?:question\s*)?papers?|sample\s*papers?)\b", re.IGNORECASE)),
    ("question_bank", re.compile(r"\b(?:question\s*bank|important\s*questions?|imp\s*questions?|viva\s*questions?)\b", re.IGNORECASE)),
    ("syllabus", re.compile(r"\b(?:syllabus|curriculum|course\s*outcomes?)\b", re.IGNORECASE)),
    ("notes", re.compile(r"\b(?:notes?|handwritten|pdf|study\s*material|textbook|lab\s*manual|solution)\b", re.IGNORECASE)),
]

_STUDY_TRIGGERS_RE = re.compile(
    r"\b(?:vtu|notes?|syllabus|question\s*bank|question\s*papers?|pyq|model\s*papers?|"
    r"study\s*material|pdf|module\s*[1-5]|scheme|lab\s*manual|handwritten|"
    r"vtucircle|vturesource|vtu\.ac\.in)\b",
    re.IGNORECASE,
)
_REALTIME_TRIGGERS_RE = re.compile(
    r"\b(?:latest|today|recent|current|news|update|updates|circular|notification|"
    r"timetable|time\s*table|exam\s*dates?|result\s*date|search\s+web|online|"
    r"look\s*up|find\s+links?)\b",
    re.IGNORECASE,
)
_CAMPUS_LOCAL_RE = re.compile(
    r"\b(?:aitm|angadi|hostel|bus\s*route|transport|canteen|principal|director|"
    r"campus\s*map|belagavi|belgaum|savagaon|intake|seats|scholarship\s*cell|anti\s*ragging)\b",
    re.IGNORECASE,
)


def _infer_from_code(code):
    inferred = {}
    if not code:
        return inferred
    if code.startswith("B"):
        inferred["scheme"] = "2022"
        m = re.search(r"([1-8])[0-9]{2}[A-Z]?$", code)
        if m:
            inferred["semester"] = m.group(1)
    else:
        m_prefix = re.match(r"^(1[578]|2[12])[A-Z]+([1-8])", code)
        if m_prefix:
            inferred["scheme"] = "20" + m_prefix.group(1)
            inferred["semester"] = m_prefix.group(2)
    if code in KNOWN_VTU_CODES:
        inferred["subject_name"] = KNOWN_VTU_CODES[code]
    return inferred


def extract_academic_entities(text):
    """Extract VTU subject code, subject name, semester, scheme, module, and material type."""
    raw = (text or "").strip()
    if not raw:
        return {}

    found = {}

    code_match = _CODE_RE.search(raw)
    if code_match:
        code = code_match.group(1).upper()
        found["subject_code"] = code
        found.update(_infer_from_code(code))

    scheme_match = _SCHEME_RE.search(raw)
    if scheme_match:
        found["scheme"] = scheme_match.group(1)

    sem_match = _SEM_RE.search(raw)
    if sem_match:
        found["semester"] = sem_match.group(1) or sem_match.group(2)

    mod_match = _MOD_RE.search(raw)
    if mod_match:
        found["module"] = mod_match.group(1) or mod_match.group(2)

    lowered = raw.lower()
    # Match longest alias first so "operating systems" wins over "os".
    for alias in sorted(SUBJECT_ALIASES.keys(), key=len, reverse=True):
        if re.search(r"\b" + re.escape(alias) + r"\b", lowered):
            found["subject_name"] = SUBJECT_ALIASES[alias]
            break

    for mtype, pat in MATERIAL_PATTERNS:
        if pat.search(raw):
            found["material_type"] = mtype
            break

    return found


def merge_academic_context(prev_ctx, new_entities):
    """Persist academic details across turns, refreshing only newly specified fields."""
    merged = dict(prev_ctx or {})
    if not new_entities:
        return merged

    # If user explicitly switches to a brand-new subject code or subject name, clear stale module unless provided.
    switching_subject = (
        ("subject_code" in new_entities and new_entities["subject_code"] != merged.get("subject_code"))
        or ("subject_name" in new_entities and new_entities["subject_name"] != merged.get("subject_name"))
    )
    if switching_subject and "module" not in new_entities:
        merged.pop("module", None)

    for key in ("subject_code", "subject_name", "semester", "scheme", "module", "material_type"):
        if new_entities.get(key):
            merged[key] = new_entities[key]
    return merged


def format_academic_label(ctx):
    """Human-readable summary pill for UI and search queries."""
    if not ctx:
        return ""
    parts = []
    if ctx.get("subject_code"):
        parts.append(ctx["subject_code"])
    if ctx.get("subject_name"):
        parts.append(ctx["subject_name"])
    if ctx.get("scheme"):
        parts.append(f"{ctx['scheme']} Scheme")
    if ctx.get("semester"):
        parts.append(f"Sem {ctx['semester']}")
    if ctx.get("module"):
        parts.append(f"Module {ctx['module']}")
    return " · ".join(parts)


def classify_search_need(text, new_entities, merged_ctx, mode="college"):
    """Decide whether to run Tavily real-time web search & PDF retrieval.

    Returns 'pdf' | 'web' | None.
    """
    raw = (text or "").strip()
    if not raw:
        return None

    has_study_trigger = bool(_STUDY_TRIGGERS_RE.search(raw))
    has_realtime_trigger = bool(_REALTIME_TRIGGERS_RE.search(raw))
    has_campus_local = bool(_CAMPUS_LOCAL_RE.search(raw))

    if new_entities.get("subject_code") or new_entities.get("material_type"):
        return "pdf"

    if has_study_trigger:
        return "pdf"

    # Follow-up in an existing academic session: e.g. "module 3?" or "question papers for this?"
    if (new_entities.get("module") or new_entities.get("semester") or new_entities.get("scheme")) and (
        merged_ctx.get("subject_code") or merged_ctx.get("subject_name")
    ):
        return "pdf"

    if has_realtime_trigger:
        if has_campus_local and "vtu" not in raw.lower():
            return None
        return "web"

    if mode == "college" and not has_campus_local and new_entities.get("subject_name") and (
        "pdf" in raw.lower() or "note" in raw.lower() or "download" in raw.lower() or "find" in raw.lower()
    ):
        return "pdf"

    return None
