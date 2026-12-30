import { existsSync, readFileSync } from 'fs'
import { glob } from 'fs/promises'
import path from 'path'

// Tests with no single source file in their workspace
const exceptions = [
  'api/test/sentryPrivacy.test.ts',
  'portal-backend/api/test/config.test.ts',
  'portal-backend/api/test/sentryPrivacy.test.ts',
  'portal/test/imageDimensions.test.ts',
  'portal/test/locale.test.ts',
]

const workspacePatterns = Array.from(
  readFileSync('pnpm-workspace.yaml', 'utf-8')
    .split(/^packages:\s*$/m)[1]
    .split(/^\S/m)[0]
    .matchAll(/^\s+-\s+['"]?([^'"#\s]+)['"]?/gm),
  match => match[1],
)

const sourceExtensions = ['.js', '.ts', '.tsx']

const isSourceFile = (stem: string) =>
  sourceExtensions.some(extension => existsSync(`${stem}${extension}`))

const isSourceModule = (stem: string) =>
  isSourceFile(stem) || isSourceFile(path.join(stem, 'index'))

const getUnmirroredTests = async function (testDir: string) {
  const workspace = path.dirname(testDir)
  const sourceDir = existsSync(path.join(workspace, 'src'))
    ? path.join(workspace, 'src')
    : workspace
  const testFiles = await Array.fromAsync(
    glob('**/*.test.{ts,tsx}', { cwd: testDir }),
  )

  return testFiles
    .map(file => path.join(testDir, file).split(path.sep).join('/'))
    .filter(file => !exceptions.includes(file))
    .filter(function (file) {
      const stem = path.join(
        sourceDir,
        path.relative(testDir, file).replace(/\.test\.tsx?$/, ''),
      )
      return !isSourceModule(stem) && !isSourceFile(path.dirname(stem))
    })
}

const testDirs = await Array.fromAsync(
  glob(workspacePatterns.map(pattern => `${pattern}/test`)),
)
const unmirrored = (await Promise.all(testDirs.map(getUnmirroredTests))).flat()

if (unmirrored.length > 0) {
  console.error(
    `These tests don't mirror a source file, or a folder named after one:\n${unmirrored.join('\n')}`,
  )
  process.exitCode = 1
}
