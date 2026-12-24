// Builds the site and publishes dist/ to the gh-pages branch, which GitHub Pages serves.
// Used while GitHub Actions is unavailable on the account; the Actions workflow in
// .github/workflows/deploy.yml does the same job once it can run.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

const run = (cmd, cwd = '.') => execSync(cmd, { cwd, stdio: 'inherit' });
const remote = execSync('git remote get-url origin').toString().trim();

run('npm run build');
rmSync('dist/.git', { recursive: true, force: true });
run('git init -q -b gh-pages', 'dist');
run('git add -A', 'dist');
run('git commit -q -m "deploy: built site"', 'dist');
run(`git push -f ${remote} gh-pages`, 'dist');
rmSync('dist/.git', { recursive: true, force: true });
console.log('Deployed to gh-pages.');
