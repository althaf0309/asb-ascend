import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle, MapPin, MessageCircle } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import CourseAnswers from '@/components/CourseAnswers';
import InquiryForm from '@/components/InquiryForm';
import topics from '@/data/aiCourseTopics.json';
import { relatedPages } from '@/lib/relatedPages';
import { absoluteUrl, removeJsonLd, seoPageTitle, setJsonLd, setPageSeo } from '@/lib/seo';

type Topic = (typeof topics)[number];
type KeywordPage = { family: string; slug: string; title: string; intent: string; location: string; question: boolean; description: string; metaTitle: string; metaDescription: string };
type KeywordPageChunk = { default: KeywordPage[] };
const loadKeywordPageChunks = (chunks: Record<string, () => Promise<KeywordPageChunk>>) =>
  Promise.all(Object.keys(chunks).sort().map((key) => chunks[key]())).then((modules) => modules.flatMap((module) => module.default));
const keywordPageLoaders: Record<string, () => Promise<KeywordPage[]>> = {
  'data-science-ai': () => loadKeywordPageChunks(import.meta.glob<KeywordPageChunk>('@/data/seoTopicKeywordPages/data-science-ai/*.json')),
  'robotics-ai': () => loadKeywordPageChunks(import.meta.glob<KeywordPageChunk>('@/data/seoTopicKeywordPages/robotics-ai/*.json')),
  'machine-learning-ai': () => loadKeywordPageChunks(import.meta.glob<KeywordPageChunk>('@/data/seoTopicKeywordPages/machine-learning-ai/*.json')),
  'deep-learning-ai': () => loadKeywordPageChunks(import.meta.glob<KeywordPageChunk>('@/data/seoTopicKeywordPages/deep-learning-ai/*.json')),
};
const topicBySlug = (slug?: string) => topics.find((item) => item.slug === slug?.toLowerCase());
const intentLabels: Record<string, string> = {
  question: 'Direct answer', fees: 'Fees and cost', duration: 'Duration', eligibility: 'Eligibility',
  beginner: 'Beginners', delivery: 'Online and classroom', placement: 'Placement support',
  internship: 'Internship', career: 'Careers', curriculum: 'Syllabus', projects: 'Projects',
  certification: 'Certification', institute: 'Training institute', comparison: 'Course comparison', course: 'Course guide',
};
const courseLocations = [
  ['Trivandrum', 'trivandrum'], ['Kazhakootam and Technopark', 'kazhakootam-technopark'],
  ['Kochi and Ernakulam', 'kochi-ernakulam'], ['Kozhikode and Calicut', 'kozhikode-calicut'],
  ['Thrissur', 'thrissur'], ['Kollam', 'kollam'], ['Kottayam', 'kottayam'],
  ['Kannur', 'kannur'], ['Alappuzha', 'alappuzha'], ['Palakkad', 'palakkad'], ['Malappuram', 'malappuram'],
];

export default function AiTopicCourse() {
  const { slug } = useParams();
  const { pathname } = useLocation();
  const family = pathname.split('/')[2]?.toLowerCase();
  const topic = topicBySlug(family) as Topic | undefined;
  const [keywordPages, setKeywordPages] = useState<KeywordPage[]>([]);
  const [pagesLoaded, setPagesLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setPagesLoaded(false);
    setFailed(false);
    setKeywordPages([]);
    const load = keywordPageLoaders[family || ''];
    if (!load) { setPagesLoaded(true); return; }
    load().then((pages) => { if (!cancelled) setKeywordPages(pages); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setPagesLoaded(true); });
    return () => { cancelled = true; };
  }, [family]);
  const page = keywordPages.find((item) => item.family === family && item.slug === slug) as KeywordPage | undefined;
  const pagesForTopic = keywordPages.filter((item) => item.family === family);
  const pageTitle = page?.title || topic?.title || 'AI course guide';
  const path = topic ? `/course-training/${topic.slug}${page ? `/${page.slug}` : ''}` : '/courses/ai';
  const answer = page?.description || topic?.intro || 'Browse AI training courses at ASB Training Hub.';
  const description = page?.metaDescription || answer;
  const hero = topic ? `/generated/ai-topics/${topic.slug}.svg` : '/site-logo.png';
  const related = page ? relatedPages(pagesForTopic, page, (item) => (page.location && page.location !== 'Kerala' ? item.location === page.location : item.intent === page.intent)) : [];
  const intentGroups = [...new Set(pagesForTopic.map((item) => item.intent))];

  useEffect(() => {
    // A failed download is not a missing page, so it must never set noindex.
    if (slug && failed) return;
    if (!topic || (slug && pagesLoaded && !page)) {
      setPageSeo({ title: 'AI Course Page Not Found | ASB', description: 'Browse AI training courses at ASB Training Hub.', path: '/courses/ai', noindex: true });
      return;
    }
    if (slug && !pagesLoaded) return;

    setPageSeo({ title: page?.metaTitle || seoPageTitle(pageTitle), description, path, image: hero });
    const crumbItems: Array<[string, string]> = [['Home', '/'], ['AI courses', '/ai-courses'], [topic.title, `/course-training/${topic.slug}`]];
    if (page) crumbItems.push([page.title, path]);
    const structured: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org', '@type': 'Course', name: page?.title || topic.label,
        description: answer, url: absoluteUrl(path), areaServed: { '@type': 'AdministrativeArea', name: page?.location ? `${page.location}, Kerala, India` : 'Kerala, India' },
        provider: { '@type': 'EducationalOrganization', name: 'ASB Training Hub', url: absoluteUrl('/') },
        hasCourseInstance: [{ '@type': 'CourseInstance', courseMode: 'blended' }],
      },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbItems.map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item: absoluteUrl(item) })) },
    ];
    if (page?.question) structured.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: page.title, acceptedAnswer: { '@type': 'Answer', text: page.description } }],
    });
    if (!page) structured.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: topic.faqs.map((faq) => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
    });
    setJsonLd('ai-topic-course', structured);
    return () => removeJsonLd('ai-topic-course');
  }, [answer, description, failed, hero, page, pageTitle, path, pagesLoaded, slug, topic]);

  if (slug && !pagesLoaded) return <main className="min-h-[60vh] pt-32 text-center"><p>Loading course guide…</p></main>;
  if (!topic || (slug && !page)) return <main className="min-h-[60vh] pt-32 text-center"><h1 className="text-3xl font-bold">{failed ? 'This page could not load' : 'Course page not found'}</h1><Link className="mt-4 inline-block text-primary" to="/courses/ai">Browse AI courses</Link></main>;

  return <main>
    <section className="relative min-h-[570px] pt-28 flex items-center overflow-hidden text-white">
      <img src={hero} alt={`${topic.label} course illustration`} width="1600" height="900" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-slate-950/75" />
      <div className="container relative mx-auto grid gap-10 px-4 py-12 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
        <div>
          <span className="font-semibold text-orange-300"><MapPin className="mr-1 inline h-4 w-4" />{page?.location || 'Kerala'} · Online and classroom options</span>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold md:text-6xl">{pageTitle}</h1>
          <p className="mt-5 max-w-3xl text-lg text-gray-200">{answer}</p>
          {page && <p className="mt-3 text-sm text-gray-200">{topic.description}</p>}
          <div className="mt-6 flex flex-wrap gap-3 text-sm"><span className="rounded-full bg-black/55 px-4 py-2">3–6 months*</span><span className="rounded-full bg-black/55 px-4 py-2">Online and offline*</span><span className="rounded-full bg-black/55 px-4 py-2">Practical course projects</span></div>
          <p className="mt-3 text-xs text-gray-300">*Published course details. Ask admissions to confirm the current batch.</p>
        </div>
        <div className="rounded-2xl bg-background p-6 text-foreground"><h2 className="text-2xl font-bold">Request course details</h2><p className="my-3 text-sm text-muted-foreground">Ask about current fees, syllabus, prerequisites and batch schedule.</p><InquiryForm stacked preselectedCourse="ai" /></div>
      </div>
    </section>

    <section className="section-padding">
      <div className="container mx-auto grid gap-12 px-4 lg:grid-cols-[1.15fr_.85fr]">
        <article>
          {page && <><h2 className="text-2xl font-bold">Answer: {page.title}</h2><p className="mt-4 text-lg leading-relaxed text-muted-foreground">{page.description}</p></>}
          <h2 className={`${page ? 'mt-10' : ''} text-3xl font-bold`}>What you will study</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{topic.description} The sequence below follows the published course syllabus; ask admissions for the complete current outline before enrolling.</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">{topic.modules.map((module) => <li key={module} className="flex gap-2 rounded-xl border p-4"><CheckCircle className="h-5 w-5 shrink-0 text-primary" />{module}</li>)}</ul>
          <h2 className="mt-10 text-2xl font-bold">Example practical projects</h2><ul className="mt-4 space-y-3">{topic.projects.map((project) => <li key={project} className="flex gap-2"><ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" />{project}</li>)}</ul>
          <h2 className="mt-10 text-2xl font-bold">Who this course may suit</h2><ul className="mt-4 space-y-3">{topic.audience.map((person) => <li key={person} className="flex gap-2"><CheckCircle className="h-5 w-5 shrink-0 text-primary" />{person}</li>)}</ul>
        </article>
        <aside className="h-fit rounded-2xl bg-muted/40 p-7"><h2 className="flex items-center gap-2 text-2xl font-bold"><BookOpen className="text-primary" />Course information</h2><p className="mt-4 text-muted-foreground">{topic.intro}</p><div className="mt-6 space-y-3">
          <Link className="flex items-center justify-between border-b pb-3 hover:text-primary" to={`/course/${topic.courseSlug}`}>Published course details <ArrowRight className="h-4 w-4" /></Link>
          <Link className="flex items-center justify-between border-b pb-3 hover:text-primary" to={`/locations/kerala/trivandrum/course/${topic.courseSlug}`}>Course in Trivandrum <ArrowRight className="h-4 w-4" /></Link>
          <Link className="flex items-center justify-between border-b pb-3 hover:text-primary" to="/locations/kerala">Explore course locations <ArrowRight className="h-4 w-4" /></Link>
          <Link className="flex items-center justify-between pb-3 hover:text-primary" to="/contact">Contact admissions <MessageCircle className="h-4 w-4" /></Link>
        </div></aside>
      </div>
    </section>

    {page && <CourseAnswers path={`ai-topic/${topic.slug}/${page.slug}`} />}
    {page ? <section className="section-padding bg-muted/20"><div className="container mx-auto max-w-4xl px-4"><h2 className="text-2xl font-bold">Related {intentLabels[page.intent] || 'course'} searches</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{related.map((item) => <Link key={item.slug} to={`/course-training/${topic.slug}/${item.slug}`} className="rounded-xl border bg-background p-4 hover:border-primary"><span className="text-xs text-primary">{item.location || intentLabels[item.intent] || 'Course guide'}</span><span className="mt-1 block font-semibold">{item.title}</span></Link>)}<Link className="rounded-xl border bg-background p-4 font-semibold hover:border-primary" to={`/course-training/${topic.slug}`}>Browse all {pagesForTopic.length.toLocaleString()} {topic.label} keyword pages</Link></div></div></section> : <section className="section-padding bg-muted/20"><div className="container mx-auto px-4"><h2 className="text-3xl font-bold">Browse {pagesForTopic.length.toLocaleString()} {topic.label} keyword pages</h2><p className="mt-3 max-w-3xl text-muted-foreground">Each page answers a search phrase from the supplied keyword list, including course, training, fees, eligibility, projects, internships and location searches.</p><div className="mt-7 space-y-4">{intentGroups.map((intent) => { const items = pagesForTopic.filter((item) => item.intent === intent); return <details key={intent} className="rounded-xl border bg-background p-5"><summary className="cursor-pointer font-bold">{intentLabels[intent] || 'Course guide'} ({items.length})</summary><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <Link key={item.slug} className="text-sm text-muted-foreground hover:text-primary" to={`/course-training/${topic.slug}/${item.slug}`}>{item.title}</Link>)}</div></details>; })}</div></div></section>}

    {!page && <section className="section-padding"><div className="container mx-auto px-4"><h2 className="text-2xl font-bold">Course details by Kerala location</h2><div className="mt-5 flex flex-wrap gap-3">{courseLocations.map(([name, district]) => <Link key={district} className="rounded-full border px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary" to={`/locations/kerala/${district}/course/${topic.courseSlug}`}>{name}</Link>)}</div></div></section>}
    {page?.question && <section className="section-padding"><div className="container mx-auto max-w-4xl px-4"><h2 className="text-2xl font-bold">More about {topic.label}</h2>{topic.faqs.slice(0, 3).map((faq) => <article key={faq.q} className="mt-6"><h3 className="font-bold">{faq.q}</h3><p className="mt-2 leading-7 text-muted-foreground">{faq.a}</p></article>)}</div></section>}
  </main>;
}
