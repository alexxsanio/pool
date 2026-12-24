# pool

pool is an education platform that distills online liberal arts and technical contents and organizes local learning groups. It    
- ethically searches the web for a variety of focused materials like google href, open sourced webpages, online open-sourced courses and returns a research essay of designated length with a list of short result summaries    
- download open-sourced courses from a selection of sites and provide a course plan    
- and, condense the materials from open knowledge pages like [About Doughnut Economics](https://doughnuteconomics.org/about-doughnut-economics)        

https://github.com/user-attachments/assets/5c6366ae-97ba-4a22-a483-6335885d6f75

---

### How to boot it

Download ollama: https://ollama.com/download

In your terminal do:

- `cd backend`     
- `pip install -r requirements.txt`     
- `pull ollama pull qwen2.5:7b`     
- `pull ollama pull qwen2.5:14b`

To start the backend:
- `python3 main.py`    

To start the frontend:
- `cd ..`    
- `cd frontend`    
- `npm install react-markdown react-gfm`    
- `npm run dev`

