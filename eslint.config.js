import js from '@eslint/js'
import ts from 'typescript-eslint'

export default ts.config({ ignores: ['dist', 'test-results', 'docs/design/**'] }, js.configs.recommended, ...ts.configs.recommended)
