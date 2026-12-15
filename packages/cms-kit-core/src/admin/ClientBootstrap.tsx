'use client'

import type { ReactNode } from 'react'
import { configureClient, type CmsClientConfig } from '../client/config.js'

/** Publishes serializable CMS configuration to client modules before any child renders. */
export default function CmsClientBootstrap({ config, children }: { config: CmsClientConfig; children: ReactNode }) {
  configureClient(config)
  return <>{children}</>
}
