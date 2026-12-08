import { Cpu, Flame, Layers, Users } from 'lucide-react'

const EXPLANATIONS = [
  {
    icon: Layers,
    title: 'Picked for You (Hybrid)',
    description:
      'Combines content similarity, collaborative peer taste, and store-wide popularity into one balanced ranking. Gracefully adapts for new cold-start users.',
  },
  {
    icon: Cpu,
    title: 'Similar Items (Content-Based)',
    description:
      'Uses TF-IDF text vectorization and cosine similarity across product categories, tags, names, and descriptions to find items with matching attributes.',
  },
  {
    icon: Users,
    title: 'Shoppers Like You (Collaborative)',
    description:
      'Builds a weighted user-item interaction matrix and computes user-user cosine similarity, activating only when sufficient peer overlap exists.',
  },
  {
    icon: Flame,
    title: 'Trending Now (Popularity)',
    description:
      'Ranks products using interaction volume and quality-weighted average ratings—ensuring strong recommendations even before a user has history.',
  },
]

function HowItWorks() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          How SmartReco Works
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          SmartReco is an end-to-end e-commerce product recommendation platform powered by React,
          Tailwind CSS, Python FastAPI, Pandas, NumPy, and Scikit-learn. Every interaction you make
          persists to the database and updates recommendations in real time.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXPLANATIONS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default HowItWorks
