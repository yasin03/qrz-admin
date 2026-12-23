import { redirect } from "next/navigation";

// Özlük artık /personel sayfasında sekme olarak yer alıyor.
const Page = () => {
  redirect("/personel?tab=ozluk");
};

export default Page;
