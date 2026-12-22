"""Read-only aggregation of the original Colab exports."""
import csv
import json
from collections import Counter
from math import isclose

def evaluation(root):
    def rows(file):
        with (root/file).open(encoding='utf-8-sig',newline='') as f:
            return list(csv.DictReader(f))
    names=json.loads((root/'classes.json').read_text())
    data=rows('split.csv')
    counts=Counter((r['kelas'],r['bagian']) for r in data)
    split=[[counts[c,s] for s in ('latih','validasi','uji')] for c in names]
    actual={(r['source'],r['idx']):r['kelas'] for r in data if r['bagian']=='uji'}
    stats={r['Model']:r for r in rows('hasil.csv')}
    models=[]
    for name in ['CNN','ResNet18']:
        predictions=rows(name+'_prediksi.csv')
        assert len(actual)==len(predictions) and actual=={(r['source'],r['idx']):r['kelas'] for r in predictions}
        pairs=Counter((r['kelas'],r['prediksi']) for r in predictions)
        matrix=[[pairs[a,b] for b in names] for a in names]
        tp=[row[i] for i,row in enumerate(matrix)]
        assert sum(map(sum,matrix))==len(actual)
        score=[sum(tp)/len(actual)]
        precision=[t/sum(row) for t,row in zip(tp,zip(*matrix))]
        recall=[t/sum(row) for t,row in zip(tp,matrix)]
        f1=[2*p*r/(p+r) for p,r in zip(precision,recall)]
        score.extend(sum(v)/len(names) for v in (precision,recall,f1))
        metrics=[float(stats[name][k]) for k in ['Accuracy','Precision','Recall','Macro_F1']]
        assert all(isclose(a,b) for a,b in zip(score,metrics))
        report={r['']:float(r['f1-score']) for r in rows(name+'_report.csv')}
        assert all(isclose(report[c],v) for c,v in zip(names,f1))
        history=[{k:float(v) for k,v in r.items()} for r in rows(name+'_history.csv')]
        best=int(stats[name]['Epoch'])
        assert best==max(history,key=lambda r:r['val_f1'])['epoch']
        models.append(dict(metrics=metrics,matrix=matrix,correct=sum(tp),f1=f1,history=history,best=best))
    return dict(split=split,models=models,n=len(actual),total=len(data))
