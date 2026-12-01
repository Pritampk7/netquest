/** The teaching column: lesson, challenge, sample input, and a revealable hint. */
import { useState } from 'react'
import { BookOpen, Lightbulb, Target } from 'lucide-react'
import type { MissionDetail } from '@/types/domain'
import styles from './MissionPage.module.css'

function paragraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
}

export function MissionBrief({ mission }: { mission: MissionDetail }) {
  const [hintOpen, setHintOpen] = useState(false)

  return (
    <div className={styles.brief}>
      <section className={styles.briefBlock}>
        <h3 className={styles.briefHeading}>
          <BookOpen size={15} /> Lesson
        </h3>
        {paragraphs(mission.lesson).map((para, index) => (
          <p key={index} className={styles.briefText}>
            {para}
          </p>
        ))}
      </section>

      <section className={`${styles.briefBlock} ${styles.challenge}`}>
        <h3 className={styles.briefHeading}>
          <Target size={15} /> Your challenge
        </h3>
        {paragraphs(mission.challenge).map((para, index) => (
          <p key={index} className={styles.briefText}>
            {para}
          </p>
        ))}
        {mission.sample_input && (
          <div className={styles.sample}>
            <span className={styles.sampleLabel}>Sample input</span>
            <code className={styles.sampleCode}>{mission.sample_input}</code>
          </div>
        )}
      </section>

      {mission.hint && (
        <section className={styles.hint}>
          <button
            type="button"
            className={styles.hintToggle}
            onClick={() => setHintOpen((open) => !open)}
            aria-expanded={hintOpen}
          >
            <Lightbulb size={14} />
            {hintOpen ? 'Hide hint' : 'Stuck? Reveal a hint'}
          </button>
          {hintOpen && <p className={styles.hintText}>{mission.hint}</p>}
        </section>
      )}
    </div>
  )
}
