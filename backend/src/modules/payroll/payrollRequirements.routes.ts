import { Router } from 'express'
import { authenticate, authorize } from '../../middleware/auth'
import { payrollRequirementsController } from './payrollRequirements.controller'

const router = Router()

router.use(authenticate)

router.get('/', payrollRequirementsController.getAll)
router.post('/', authorize('System Administrator', 'HR Office'), payrollRequirementsController.create)
router.put('/:id', authorize('System Administrator', 'HR Office'), payrollRequirementsController.update)
router.patch('/:id/deactivate', authorize('System Administrator', 'HR Office'), payrollRequirementsController.deactivate)

export default router
