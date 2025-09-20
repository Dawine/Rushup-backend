import { app } from "./app";
import dotenv from "dotenv";
dotenv.config();

const PORT = process.env.POST || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server started on http://localhost:${PORT}`);
});
