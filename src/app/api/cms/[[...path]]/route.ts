import { cms } from '../../../../../cms.config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const { GET, POST, PUT, PATCH, DELETE } = cms.apiHandlers()
