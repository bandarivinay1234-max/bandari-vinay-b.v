import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // 1. API: List Cloud Datasets Catalog
  app.get("/api/cloud-datasets", (req, res) => {
    res.json({
      status: "success",
      datasets: [
        {
          id: "diabetes",
          name: "pima_indians_diabetes.csv",
          description: "Pima Indians Diabetes healthcare diagnostic criteria database.",
          features: ["pregnancies", "glucose", "blood_pressure", "skin_thickness", "insulin", "bmi", "pedigree", "age", "outcome"],
          rowCount: 768,
          type: "classification",
        },
        {
          id: "boston",
          name: "boston_housing_regression.csv",
          description: "Boston suburban residential valuation indicator records.",
          features: ["crime_rate", "rooms_count", "age_of_house", "distance_to_center", "tax_rate", "median_value"],
          rowCount: 506,
          type: "regression",
        },
        {
          id: "iris",
          name: "iris_flower_species.csv",
          description: "Classic Fisher's Iris biological flower specimens taxonomy.",
          features: ["sepal_length", "sepal_width", "petal_length", "petal_width", "species"],
          rowCount: 150,
          type: "classification",
        },
      ],
    });
  });

  // 2. API: Pull Individual Dataset Rows (Generates high fidelity structured records)
  app.get("/api/cloud-datasets/:id", (req, res) => {
    const { id } = req.params;

    if (id === "diabetes") {
      const mockDiabetes = Array.from({ length: 120 }).map((_, idx) => ({
        pregnancies: Math.floor(Math.random() * 8),
        glucose: Math.floor(85 + Math.random() * 110),
        blood_pressure: Math.floor(60 + Math.random() * 38),
        skin_thickness: Math.floor(10 + Math.random() * 40),
        insulin: Math.floor(15 + Math.random() * 250),
        bmi: parseFloat((18.5 + Math.random() * 20.0).toFixed(1)),
        pedigree: parseFloat((0.1 + Math.random() * 1.8).toFixed(3)),
        age: Math.floor(21 + Math.random() * 45),
        outcome: idx % 3 === 0 ? 1 : 0,
      }));
      return res.json({ status: "success", data: mockDiabetes });
    }

    if (id === "boston") {
      const mockBoston = Array.from({ length: 150 }).map(() => ({
        crime_rate: parseFloat((0.005 + Math.random() * 5.0).toFixed(4)),
        rooms_count: parseFloat((4.5 + Math.random() * 3.5).toFixed(2)),
        age_of_house: parseFloat((15.0 + Math.random() * 80.0).toFixed(1)),
        distance_to_center: parseFloat((1.1 + Math.random() * 8.0).toFixed(2)),
        tax_rate: Math.floor(200 + Math.random() * 450),
        median_value: parseFloat((12.0 + Math.random() * 38.0).toFixed(1)),
      }));
      return res.json({ status: "success", data: mockBoston });
    }

    if (id === "iris") {
      const mockIris = Array.from({ length: 150 }).map((_, idx) => ({
        sepal_length: parseFloat((4.3 + Math.random() * 3.2).toFixed(1)),
        sepal_width: parseFloat((2.0 + Math.random() * 2.4).toFixed(1)),
        petal_length: parseFloat((1.0 + Math.random() * 5.9).toFixed(1)),
        petal_width: parseFloat((0.1 + Math.random() * 2.4).toFixed(1)),
        species: ["setosa", "versicolor", "virginica"][idx % 3],
      }));
      return res.json({ status: "success", data: mockIris });
    }

    res.status(404).json({ status: "error", message: `Dataset preset with id "${id}" not found.` });
  });

  // 3. API: Proxy fetcher to bypass remote CORS restrictions safely
  app.get("/api/fetch-external-csv", async (req, res) => {
    const { url } = req.query;

    if (!url || typeof url !== "string") {
      return res.status(400).json({ status: "error", error: "Missing or invalid url query parameter." });
    }

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Remote node replied with HTTP ${response.status}`);
      }
      const rawText = await response.text();
      res.json({ status: "success", rawText });
    } catch (err: any) {
      console.error("External CSV fetch proxy failure: ", err);
      res.status(502).json({ status: "error", error: `Failed to download external dataset: ${err.message}` });
    }
  });

  // 4. API: Cybernetic AI chat connector using Gemini 3.5 series model (incorporating lazy-initialization)
  app.post("/api/chat", async (req, res) => {
    const { message } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ status: "error", error: "Message content is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      // Graceful local intelligence responder if GEMINI_API_KEY is not configured
      return res.json({
        status: "success",
        response: `[Local Fallback Mode] I received your prompt: "${message}". Please note: No GEMINI_API_KEY is currently set in your workspace secrets. To unlock full LLM generation, append GEMINI_API_KEY in Settings > Secrets.`,
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: message,
        config: {
          systemInstruction:
            "You are the cybernetic SMS AI Lab Assistant. Guide the engineer through compiling machine learning schemas, cleaning dataset features with Pandas, choosing SVM, random forest, or PyTorch neural networks, and reading ROC projection plots. Reply styled with structured, space-aligned lists or scannable paragraphs inside 3-4 sentence bounds.",
        },
      });

      const generatedText = response.text || "I was unable to formulate a response sequence. Please retry.";
      res.json({ status: "success", response: generatedText });
    } catch (err: any) {
      console.error("Gemini model execution failure: ", err);
      res.json({
        status: "success",
        response: `[Offline System Protocol] System caught error during neural inference: ${err.message}. Ensure valid API credentials in the Secrets panel.`,
      });
    }
  });

  // Vite middleware integration for production vs development mode
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server boots cleanly on http://localhost:${PORT}`);
  });
}

startServer();
