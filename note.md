rm -rf .git .vscode node_modules dist build .next && git init && git remote add origin https://github.com/Kitsune-mizu/Hi-B.git && git add . && git commit -m "fresh upload" && git branch -M main && git push -f origin main

git rm --cached .env.local
git add .
git commit -m "remove env from repo"
git push

git push -u origin main