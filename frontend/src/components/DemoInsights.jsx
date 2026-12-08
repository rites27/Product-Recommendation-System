import { Activity, BarChart3, Eye, Heart, Star } from 'lucide-react'
import ActivityShelves from './ActivityShelves'
import HowItWorks from './HowItWorks'

function DemoInsights({
  currentUser,
  recentInteractions,
  onInspect,
}) {
  const kpis = [
    {
      label: 'Total Interactions',
      value: currentUser?.interaction_count ?? 0,
      icon: Activity,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Liked Products',
      value: currentUser?.likes_count ?? 0,
      icon: Heart,
      tone: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Product Views',
      value: currentUser?.views_count ?? 0,
      icon: Eye,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Star Ratings',
      value: currentUser?.ratings_count ?? 0,
      icon: Star,
      tone: 'bg-amber-50 text-amber-600',
    },
  ]

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <BarChart3 className="h-3.5 w-3.5" />
            User Insights &amp; Activity
          </div>
          <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {currentUser ? `${currentUser.display_name} — Profile & Signal Analytics` : 'Profile Analytics'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time activity metrics for user #{currentUser?.id ?? '—'}.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon
            return (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
                  {kpi.value}
                </div>
              </div>
            )
          })}
        </div>

        {currentUser && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Saved Preferences:</span>
            {(currentUser.preferred_categories || []).length > 0 ? (
              currentUser.preferred_categories.map((cat) => (
                <span
                  key={cat}
                  className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700"
                >
                  {cat}
                </span>
              ))
            ) : (
              <span className="text-slate-400">None selected</span>
            )}
          </div>
        )}
      </section>

      <ActivityShelves
        recentInteractions={recentInteractions}
        onInspect={onInspect}
      />

      <HowItWorks />
    </div>
  )
}

export default DemoInsights
