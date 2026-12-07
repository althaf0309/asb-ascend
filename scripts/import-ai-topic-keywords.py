"""Build one stable SEO landing-page record for every supplied topic keyword."""
from hashlib import sha1
from pathlib import Path
import json
import re
import sys
import unicodedata

SOURCE_DIR = Path(sys.argv[1])
OUTPUT = Path(sys.argv[2])
families = ["data-science-ai", "robotics-ai", "machine-learning-ai", "deep-learning-ai"]
places = [
    "Thiruvananthapuram", "Pathanamthitta", "Kazhakootam", "Kazhakkootam", "Kazhakkoottam",
    "Technopark", "Kasaragod", "Kozhikode", "Calicut", "Alappuzha", "Alleppey", "Malappuram",
    "Ernakulam", "Trivandrum", "Kochi", "Thrissur", "Palakkad", "Kottayam", "Kollam", "Kannur",
    "Wayanad", "Idukki", "Kakkanad", "Kalamassery", "Thrikkakara", "Pallippuram", "Akkulam",
    "Ramanattukara", "Pantheerankavu", "Koratty", "Kerala",
]


def slugify(value):
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def intent_for(title):
    value = title.lower()
    for needle, intent in [
        ("fee", "fees"), ("cost", "fees"), ("price", "fees"), ("duration", "duration"), ("how long", "duration"),
        ("eligib", "eligibility"), ("beginner", "beginner"), ("after 12", "eligibility"), ("plus two", "eligibility"),
        ("placement", "placement"), ("internship", "internship"), ("career", "career"), ("job", "career"),
        ("online", "delivery"), ("offline", "delivery"), ("classroom", "delivery"), ("weekend", "delivery"),
        ("syllabus", "curriculum"), ("curriculum", "curriculum"), ("project", "projects"), ("hands-on", "projects"),
        ("certif", "certification"), ("institute", "institute"), ("academy", "institute"), ("center", "institute"),
        ("best ", "comparison"), ("top ", "comparison"), ("compare", "comparison"), ("recommend", "comparison"),
    ]:
        if needle in value:
            return intent
    if re.match(r"^(what|which|where|when|how|is|can|does|do|who|are|why)\b", value) or " faq" in value:
        return "question"
    return "course"


def is_question(title):
    value = title.strip().lower()
    return value.endswith("?") or bool(re.match(r"^(what|which|where|when|how|is|can|does|do|who|are|why)\b", value)) or " faq" in value


def location_for(title):
    for place in sorted(places, key=len, reverse=True):
        if re.search(rf"\b{re.escape(place)}\b", title, re.I):
            return place
    return ""


def serp_title(title):
    words = title.split()
    while words and len(" ".join(words) + " | ASB") > 60:
        words.pop()
    return f"{' '.join(words).rstrip(' ,:;?-')} | ASB" if words else "AI Course Guide | ASB"


def serp_description(answer):
    if len(answer) <= 155:
        return answer
    clipped = answer[:154]
    if " " in clipped:
        clipped = clipped.rsplit(" ", 1)[0]
    return clipped.rstrip(" ,;:") + "…"


pages = []
details = {
    "data-science-ai": {
        "label": "Data Science + AI",
        "duration": "3–6 months",
        "overview": "Statistics, data preparation, visualization, SQL, machine learning, deep learning foundations and deployment.",
    },
    "robotics-ai": {
        "label": "Robotics + AI",
        "duration": "3–6 months",
        "overview": "Robot kinematics, sensors, control, computer vision, path planning, ROS and autonomous-system projects.",
    },
    "machine-learning-ai": {
        "label": "Machine Learning",
        "duration": "3–6 months",
        "overview": "Python, supervised and unsupervised learning, feature engineering, model evaluation, tuning and deployment.",
    },
    "deep-learning-ai": {
        "label": "Deep Learning",
        "duration": "3–6 months",
        "overview": "Neural networks, CNNs, sequence models, transformers, transfer learning and GPU-based model training.",
    },
}


def answer_for(family, intent, location):
    item = details[family]
    place = f" for learners in {location}" if location else " in Kerala"
    if intent == "fees":
        return f"Current {item['label']} course fees depend on the batch. Ask ASB Training Hub for a written fee breakdown, syllabus, schedule and payment terms before enrolling."
    if intent == "duration":
        return f"The published {item['label']} course duration is {item['duration']}. Confirm the current batch calendar and weekly schedule with admissions."
    if intent == "eligibility":
        return f"Entry requirements depend on your background. Share your education and experience with admissions to confirm prerequisites and the suitable starting level for {item['label']} training."
    if intent == "beginner":
        return f"Beginners should confirm prerequisites and foundation support before enrolling. The course focuses on {item['overview'].lower()} Contact admissions with your current experience for guidance."
    if intent == "delivery":
        return f"The published course lists online and offline options. Classroom training is at the Technopark-area campus in Kazhakootam, Trivandrum; learners elsewhere can ask about current live-online batches{place}."
    if intent == "placement" or intent == "internship":
        return f"The published course listing indicates internship support. Ask admissions about current eligibility, internship format and career-support terms. Job offers are not guaranteed."
    if intent == "comparison":
        return f"Compare {item['label']} options by syllabus depth, guided practical hours, project reviews, prerequisites, delivery mode and current fees. ASB Training Hub publishes a {item['duration']} course covering {item['overview'].lower()}"
    if intent == "certification":
        return f"Ask ASB Training Hub to confirm the current {item['label']} certificate requirements, assessment method and awarding organization before enrolling. The published course focuses on {item['overview'].lower()}"
    if intent == "projects":
        return f"The {item['label']} course connects guided practice with applied work. Its published topics include {item['overview'].lower()} Ask admissions for the current project list and assessment format."
    if intent == "curriculum":
        return f"The published {item['label']} curriculum covers {item['overview'].lower()} Request the current detailed syllabus and batch schedule before enrolling."
    if intent == "career":
        return f"Career preparation for {item['label']} starts with demonstrable skills and reviewed projects. The course covers {item['overview'].lower()} Ask admissions which career-support services are included in the current batch."
    if intent == "institute":
        return f"ASB Training Hub offers {item['label']} training from its campus near Technopark in Kazhakootam, Trivandrum, and lists online and offline delivery. Confirm current batch availability{place}."
    if location and location.lower() not in {"kerala", "trivandrum", "thiruvananthapuram", "kazhakootam", "technopark", "kochi", "ernakulam"}:
        return f"ASB Training Hub's classroom campus is near Technopark in Kazhakootam, Trivandrum. Learners in {location} can ask about live-online availability. The published course covers {item['overview'].lower()}"
    return f"ASB Training Hub's {item['label']} course runs for {item['duration']} and lists online and offline options. It covers {item['overview']} Confirm the current syllabus and batch availability{place}."


for family in families:
    titles = [line.strip() for line in (SOURCE_DIR / f"{family}.txt").read_text(encoding="utf-8").splitlines() if line.strip()]
    used_slugs = set()
    for title in titles:
        slug = slugify(title)
        if slug in used_slugs:
            slug = f"{slug}-{sha1(title.encode('utf-8')).hexdigest()[:7]}"
        used_slugs.add(slug)
        intent = intent_for(title)
        location = location_for(title)
        answer = answer_for(family, intent, location)
        pages.append({
            "family": family,
            "slug": slug,
            "title": title[0].upper() + title[1:],
            "intent": intent,
            "location": location,
            "question": is_question(title),
            "description": answer,
            "metaTitle": serp_title(title),
            "metaDescription": serp_description(answer),
        })

OUTPUT.write_text(json.dumps(pages, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
split_dir = OUTPUT.parent / "seoTopicKeywordPages"
split_dir.mkdir(parents=True, exist_ok=True)
for family in families:
    grouped = [page for page in pages if page["family"] == family]
    previous = split_dir / f"{family}.json"
    if previous.exists():
        previous.unlink()
    family_dir = split_dir / family
    family_dir.mkdir(parents=True, exist_ok=True)
    for old_file in family_dir.glob("*.json"):
        old_file.unlink()
    for start in range(0, len(grouped), 100):
        chunk = grouped[start:start + 100]
        output = family_dir / f"part-{start // 100 + 1:02d}.json"
        output.write_text(json.dumps(chunk, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"Generated {len(pages)} keyword pages across {len(families)} topics")
