// The interests a reader arrives with. Every post picks exactly one `topic`.
// Order here is the order on the site. A topic with no posts stays hidden.
export const TOPICS = [
  { slug: 'algorithms', icon: 'braces', hue: 285, name: 'Algorithms & CP', blurb: 'LeetCode and Codeforces write-ups: the idea, the proof sketch, the code.' },
  { slug: 'systems', icon: 'server', hue: 195, name: 'Systems', blurb: 'Schedulers, queues, networks and distributed systems, from the failure modes up.' },
  { slug: 'low-latency', icon: 'zap', hue: 65, name: 'Low latency', blurb: 'C++, trading engines and where the microseconds go.' },
  { slug: 'ai', icon: 'sparkles', hue: 350, name: 'AI & agents', blurb: 'Retrieval, agents and the infrastructure that keeps them honest.' },
  { slug: 'science', icon: 'atom', hue: 220, name: 'Science', blurb: 'Big results in physics and maths, rebuilt small enough to run in your browser.' },
  { slug: 'business', icon: 'trending-up', hue: 130, name: 'Business', blurb: 'How companies grow, hire and run out of cash, worked through with real numbers.' },
] as const;

export type TopicSlug = (typeof TOPICS)[number]['slug'];
export const topicSlugs = TOPICS.map((t) => t.slug) as [TopicSlug, ...TopicSlug[]];
export const topicOf = (slug: string) => TOPICS.find((t) => t.slug === slug)!;
