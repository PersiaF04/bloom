import { motion, useReducedMotion } from 'motion/react'
import type { PlantProps } from '../contracts'
import { Seedling } from './Seedling'

export interface AnimatedPlantProps extends PlantProps {
  progress?: number
  wilted?: boolean
  /** Play the short grow celebration (skipped under reduced motion). */
  celebrate?: boolean
}

export function Plant({ spec, size, progress = 1, wilted = false, celebrate = false }: AnimatedPlantProps) {
  const reduce = useReducedMotion()
  const animate = celebrate && !reduce && !wilted
  return (
    <motion.div
      data-testid="plant"
      data-animated={animate}
      style={{ display: 'inline-block', lineHeight: 0, transformOrigin: '50% 100%' }}
      initial={animate ? { scale: 0.85 } : false}
      animate={animate ? { scale: [0.85, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: animate ? 0.8 : 0 }}
    >
      <Seedling spec={spec} size={size} progress={progress} wilted={wilted} />
    </motion.div>
  )
}
