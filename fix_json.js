const fs = require('fs');
const file = './data/plants.json';
let data = JSON.parse(fs.readFileSync(file));

data.forEach(p => {
  if (p.images) {
    let newImages = [];
    p.images.forEach(imgUrl => {
      try {
        let urlObj = new URL(imgUrl);
        let filePath = urlObj.pathname.split('Special:FilePath/')[1];
        if (filePath) {
          filePath = decodeURIComponent(filePath);
          // Split by comma in case multiple files were grouped in one string
          let parts = filePath.split(',');
          parts.forEach(part => {
            part = part.trim().replace(/^['"]+|['"]+$/g, '');
            if (part && (part.toLowerCase().endsWith('.jpg') || part.toLowerCase().endsWith('.png') || part.toLowerCase().endsWith('.jpeg') || part.toLowerCase().endsWith('.gif'))) {
              newImages.push('https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(part) + '?width=600');
            }
          });
        } else {
          newImages.push(imgUrl);
        }
      } catch (e) {
        newImages.push(imgUrl);
      }
    });
    p.images = [...new Set(newImages)];
  }
});

fs.writeFileSync(file, JSON.stringify(data, null, 2));
console.log('Fixed JSON images!');
