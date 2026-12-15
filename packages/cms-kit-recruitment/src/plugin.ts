import { route, type CmsPlugin } from '@cms-kit/core/plugin'
import { migrations } from './migrations.generated.js'
import * as adminJobs from './api/admin-jobs.js'
import * as adminForm from './api/admin-job-application-form.js'
import * as adminProcess from './api/admin-job-application-process.js'
import * as jobsApply from './api/jobs-apply.js'
import * as jobsForm from './api/jobs-application-form.js'
import * as jobsResume from './api/jobs-resume.js'
import JobsPage from './admin/JobsPage.js'

/**
 * Recruitment: job vacancies (stored as `job` items of site-content), public application form + resume upload,
 * applicant pipeline, interview scheduling and email notifications.
 * Env: CMS_COMPANY_NAME, JOB_REFERENCE_PREFIX, GMAIL_USER / GMAIL_APP_PASSWORD (see README), JOB_MAIL_FROM, JOB_MAIL_REPLY_TO.
 */
export function recruitmentPlugin(): CmsPlugin {
  return {
    id: 'recruitment',
    name: 'Recruitment',
    version: '0.1.0',
    dependsOn: ['core', 'site-content'],
    migrations,
    requiredColumns: { job_applications: ['id', 'job_id', 'status'], job_email_outbox: ['id'] },
    api: [
      route('admin/jobs', adminJobs),
      route('admin/job-application-form', adminForm),
      route('admin/job-application-process', adminProcess),
      route('jobs/apply', jobsApply),
      route('jobs/application-form', jobsForm),
      route('jobs/resume', jobsResume),
    ],
    admin: {
      pages: [{ path: 'recruitment', title: 'Recruitment', component: JobsPage, roles: ['admin', 'editor'] }],
      nav: [{ kind: 'link', key: 'recruitment', section: 'Content', label: 'Recruitment', icon: 'briefcase', href: 'recruitment' }],
    },
  }
}
